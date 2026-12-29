// Exécuté par Node DANS le conteneur app, sous son UID (1001), via SSH.
// Entrée : références du dump restauré (JSON par ligne, jamais affiché).
// Sortie : manifeste exact des fichiers privés, dont toutes ces références.
// Aucun fichier n'est modifié et aucune référence/aucun contenu n'est journalisé.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const readline = require("node:readline");
const { pipeline } = require("node:stream/promises");

const NAME = /^(?:[a-z0-9_-]{1,128}\.pdf|guide-[a-f0-9]{64}\.webp)$/;
const RESERVED_PDF = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\.pdf$/;
const isPrivateName = name => NAME.test(name) && !RESERVED_PDF.test(name);
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_WEBP = 8 * 1024 * 1024;

function assetName(gameId, version, assetId) {
  return "guide-" + crypto.createHash("sha256").update(JSON.stringify([gameId, version, assetId])).digest("hex") + ".webp";
}

function isId(value) {
  return typeof value === "string" && value.length <= 100 && ID.test(value);
}

function addReference(expected, ref) {
  if (ref.type === "pdf") {
    if (typeof ref.name !== "string" || !isPrivateName(ref.name) || !ref.name.endsWith(".pdf") ||
        !Number.isSafeInteger(ref.bytes) || ref.bytes <= 0 ||
        (expected.has(ref.name) && expected.get(ref.name) !== ref.bytes))
      throw new Error("Référence PDF invalide dans le dump restauré.");
    expected.set(ref.name, ref.bytes);
    return;
  }
  if (ref.type !== "guide" || typeof ref.gameId !== "string" || !ref.gameId ||
      !ref.pack || !isId(ref.pack.version) || !Array.isArray(ref.pack.configurations) || !ref.pack.configurations.length)
    throw new Error("Référence de parcours invalide dans le dump restauré.");
  for (const config of ref.pack.configurations) {
    if (!Array.isArray(config.materiel) || !Array.isArray(config.etapes))
      throw new Error("Configuration de parcours invalide dans le dump restauré.");
    for (const item of [...config.materiel, ...config.etapes]) {
      if (!item || (item.visuels !== undefined && !Array.isArray(item.visuels)))
        throw new Error("Visuels invalides dans le dump restauré.");
      for (const visual of item.visuels ?? []) {
        if (!visual || !isId(visual.assetId)) throw new Error("Identifiant visuel invalide dans le dump restauré.");
        expected.set(assetName(ref.gameId, ref.pack.version, visual.assetId), null);
      }
    }
  }
}

async function openPrivate(dir, name) {
  if (!isPrivateName(name)) throw new Error("Nom de fichier privé inattendu.");
  // O_NOFOLLOW interdit de lire une cible arbitraire via un lien symbolique.
  // O_NONBLOCK évite tout blocage sur un FIFO avant la vérification du type.
  const target = path.join(dir, name);
  if (!(await fs.promises.lstat(target)).isFile()) throw new Error("Fichier privé non régulier : " + name);
  const file = await fs.promises.open(target,
    fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || !Number.isSafeInteger(stat.size) || stat.size <= 0 ||
        (name.endsWith(".webp") && stat.size > MAX_WEBP))
      throw new Error("Fichier privé vide, non régulier ou trop volumineux : " + name);
    return { file, stat };
  } catch (error) {
    await file.close();
    throw error;
  }
}

async function manifest(dir, input) {
  const expected = new Map();
  for await (const line of readline.createInterface({ input, crlfDelay: Infinity })) {
    if (line.trim()) {
      let ref;
      try { ref = JSON.parse(line); } catch { throw new Error("JSON de référence du dump invalide."); }
      addReference(expected, ref);
    }
  }
  const names = (await fs.promises.readdir(dir)).filter(isPrivateName).sort();
  const found = new Set(names);
  for (const name of expected.keys())
    if (!found.has(name)) throw new Error("Fichier référencé par le dump restauré, absent du stockage : " + name);

  const entries = [];
  for (const name of names) {
    const { file, stat } = await openPrivate(dir, name);
    try {
      if (expected.get(name) != null && expected.get(name) !== stat.size)
        throw new Error("Taille du livret différente du dump restauré : " + name);
      const hash = crypto.createHash("sha256");
      let bytes = 0;
      for await (const chunk of file.createReadStream({ autoClose: false })) {
        hash.update(chunk);
        bytes += chunk.length;
      }
      const after = await file.stat();
      if (bytes !== stat.size || after.size !== stat.size || after.mtimeMs !== stat.mtimeMs)
        throw new Error("Fichier privé modifié pendant sa lecture : " + name);
      entries.push({ name, bytes, sha256: hash.digest("hex") });
    } finally { await file.close(); }
  }
  return entries;
}

async function exportFile(dir, name, output) {
  const { file } = await openPrivate(dir, name);
  try {
    await pipeline(file.createReadStream({ autoClose: false }), output);
  } finally { await file.close(); }
}

async function main() {
  const dir = process.env.RULEBOOKS_DIR;
  if (!dir || !path.isAbsolute(dir)) throw new Error("Dossier privé du conteneur absent ou invalide.");
  const [mode = "manifest", name] = process.argv.slice(1); // node -e, pas de chemin de script
  if (mode === "manifest") {
    const entries = await manifest(dir, process.stdin);
    console.log("ASSET-COUNT=" + entries.length);
    for (const entry of entries) console.log("ASSET=" + entry.name + ":" + entry.bytes + ":" + entry.sha256);
    console.log("ASSET-END=1");
  } else if (mode === "export" && name) {
    await exportFile(dir, name, process.stdout);
  } else {
    throw new Error("Mode de sauvegarde privé invalide.");
  }
}

module.exports = { manifest, assetName, exportFile };
// Le code est transporté par node -e, ce qui le rend utilisable AVANT
// même le déploiement d'une nouvelle image contenant ce fichier.
if (require.main === module || !module.parent) {
  main().catch(error => {
    console.error("ECHEC stockage privé : " + error.message);
    process.exitCode = 1;
  });
}
