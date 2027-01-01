// Visuels de matériel/étapes : privés, montés avec les livrets sur le NAS.
// Noms plats et immuables pour réutiliser la sauvegarde existante, sans
// jamais placer un extrait de livret dans public/ ou dans l'image Docker.
import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { lstat, readFile, mkdir, link, rm, open } from "node:fs/promises";
import path from "node:path";
import { learningVisuals } from "@/lib/rules-guide/learning";
import { webpDimensions } from "@/lib/rules-guide/webp";
import { guideLearningSchema, learningManifestSchema, type GuideLearning } from "@/lib/validation/guide-learning";
import { getRulesGuideWithConsultationRevision, attachGuideLearning, detachGuideLearning, normalizedGuideIdentity, type StoredRulesGuide } from "./rules-guide";

export const MAX_GUIDE_VISUAL_BYTES = 8 * 1024 * 1024;
const MAX_PACK_BYTES = 4 * 1024 * 1024;

function directory(): string {
  return process.env.RULEBOOKS_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), ".rulebooks");
}
export function learningAssetName(gameId: string, version: string, assetId: string): string {
  return "guide-" + createHash("sha256").update(JSON.stringify([gameId, version, assetId])).digest("hex") + ".webp";
}
function assetFile(gameId: string, version: string, assetId: string): string {
  return path.join(/* turbopackIgnore: true */ directory(), learningAssetName(gameId, version, assetId));
}
async function boundedRead(file: string, maxBytes: number): Promise<Buffer | null> {
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.size === 0 || info.size > maxBytes) return null;
    const bytes = await readFile(file);
    return bytes.length <= maxBytes ? bytes : null;
  } catch { return null; }
}

export function missingVisual(): Response {
  return new Response("Visuel indisponible", { status: 404, headers: { "Cache-Control": "private, no-store" } });
}

/** La route doit d'abord établir le droit de lecture du guide. On ne sert
 * que les fichiers cités dans sa version actuellement enregistrée. */
export async function learningVisualResponse(gameId: string, stored: StoredRulesGuide | null, version: string, assetId: string): Promise<Response> {
  const pack = stored?.guide.apprentissageV1;
  if (!pack || pack.version !== version) return missingVisual();
  const visual = learningVisuals(pack).get(assetId);
  if (!visual) return missingVisual();
  const file = await boundedRead(assetFile(gameId, version, assetId), MAX_GUIDE_VISUAL_BYTES);
  const dims = file && webpDimensions(file);
  if (!file || !dims || dims.width !== visual.largeur || dims.height !== visual.hauteur) return missingVisual();
  return new Response(new Uint8Array(file), { headers: {
    "Content-Type": "image/webp",
    "Content-Length": String(file.length),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

// Owner-only protected route: serve exactly the reviewed bytes, never fall
// back to the raw visual accessor if the independent publication pin fails.
export async function verifiedLearningVisualResponse(gameId:string,version:string,assetId:string,expected:{sha256:string;bytes:number;largeur:number;hauteur:number}):Promise<Response>{
 const file=await boundedRead(assetFile(gameId,version,assetId),MAX_GUIDE_VISUAL_BYTES);
 const dims=file&&webpDimensions(file);
 if(!file||!dims||file.length!==expected.bytes||createHash("sha256").update(file).digest("hex")!==expected.sha256||
  dims.width!==expected.largeur||dims.height!==expected.hauteur)return missingVisual();
 return new Response(new Uint8Array(file),{headers:{"Content-Type":"image/webp","Content-Length":String(file.length),"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
}

type ImportOptions = { apply?: boolean; expectGuide?: string; expectPack?: string; expectManifest?: string; expectRevision?: string; confirmTarget?: string };
const hash = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const normalized = normalizedGuideIdentity;

/** Import local explicite. Dry-run par défaut. Application seulement
 * sur la révision relue par l'opérateur, pour le jeu/édition confirmé.
 * Le verrou évite deux imports concurrents de la même fiche. */
export async function importGuideLearning(gameId: string, packFolder: string, options: ImportOptions = {}) {
  const before = await getRulesGuideWithConsultationRevision(gameId);
  if (!before) throw new Error("Guide existant introuvable ; importe d'abord les règles.");
  const raw = await boundedRead(path.join(packFolder, "apprentissage.json"), MAX_PACK_BYTES);
  const rawManifest = await boundedRead(path.join(packFolder, "manifest.json"), MAX_PACK_BYTES);
  if (!raw || !rawManifest) throw new Error("JSON ou manifest absent, illisible ou trop volumineux.");
  const pack: GuideLearning = guideLearningSchema.parse(JSON.parse(raw.toString("utf8")));
  const manifest = learningManifestSchema.parse(JSON.parse(rawManifest.toString("utf8")));
  const packHash = hash(raw);
  if (manifest.version !== pack.version || manifest.jsonSha256 !== packHash) throw new Error("Manifest et contenu pédagogique différents.");
  if (before.guide.apprentissageV1?.version === pack.version) throw new Error("Version déjà installée ; choisis une nouvelle version pour l'éditer.");
  const guideHash = hash(JSON.stringify(before.guide));
  const gameName = before.guide.jeu.nom;
  const gameEdition = before.guide.jeu.editionConnue ?? "non renseignée";
  const target = gameName + " | " + gameEdition;
  const identityMatches = normalized(gameName) === normalized(manifest.jeu) && normalized(gameEdition) === normalized(manifest.edition);
  const visuals = learningVisuals(pack);
  const records = new Map(manifest.assets.map(asset => [asset.assetId, asset]));
  if (records.size !== visuals.size) throw new Error("Le manifest ne correspond pas à la liste des visuels.");
  let byteCount = 0;
  async function checkedAsset(assetId: string, visual: { largeur: number; hauteur: number }) {
    const expected = records.get(assetId);
    const bytes = await boundedRead(path.join(packFolder, "assets", assetId + ".webp"), MAX_GUIDE_VISUAL_BYTES);
    const dims = bytes && webpDimensions(bytes);
    if (!expected || !bytes || !dims || dims.width !== visual.largeur || dims.height !== visual.hauteur ||
        dims.width !== expected.largeur || dims.height !== expected.hauteur ||
        bytes.length !== expected.bytes || hash(bytes) !== expected.sha256)
      throw new Error(`WebP manquant, empreinte ou dimensions différentes : ${assetId}`);
    return bytes;
  }
  for (const [assetId, visual] of visuals) {
    byteCount += (await checkedAsset(assetId, visual)).length;
    if (byteCount > 200 * 1024 * 1024) throw new Error("Pack trop volumineux (200 Mo de visuels maximum).");
  }
  const summary = { jeu: gameName, editionGuide: gameEdition, jeuPack: manifest.jeu, editionPack: manifest.edition,
    perimetre: manifest.perimetre, limites: manifest.limites, identityMatches, confirmTarget: target,
    revision: before.updatedAt.toISOString(), guideSha256: guideHash, packSha256: packHash, manifestSha256: hash(rawManifest),
    version: pack.version, configurations: pack.configurations.length, visuels: visuals.size, bytes: byteCount, applique: !!options.apply };
  if (!options.apply) return summary;
  if (options.expectGuide !== guideHash || options.expectPack !== packHash || options.expectManifest !== hash(rawManifest) || options.expectRevision !== before.updatedAt.toISOString())
    throw new Error("Révision et empreintes du dry-run requises et inchangées (--expect-guide=… --expect-pack=… --expect-manifest=… --expect-revision=…).");
  if (!identityMatches && options.confirmTarget !== target)
    throw new Error("Jeu/édition différents : vérifie la correspondance puis confirme explicitement --confirm-target=« " + target + " ».");
  await mkdir(directory(), { recursive: true });
  const lockPath = path.join(/* turbopackIgnore: true */ directory(), ".guide-import-" + hash(gameId) + ".lock");
  const lock = await open(lockPath, "wx");
  try {
    // Révision à nouveau contrôlée sous le verrou avant d'écrire.
    const current = await getRulesGuideWithConsultationRevision(gameId);
    if (!current || current.updatedAt.getTime() !== before.updatedAt.getTime() || hash(JSON.stringify(current.guide)) !== guideHash)
      throw new Error("Guide modifié depuis le dry-run.");
    for (const [assetId, visual] of visuals) {
      const bytes = await checkedAsset(assetId, visual);
      const destination = assetFile(gameId, pack.version, assetId);
      // Écrire et synchroniser un fichier voisin avant publication atomique
      // sans remplacement. Un crash ne laisse jamais un WebP final partiel.
      const temporary = destination + "." + randomUUID() + ".tmp";
      try {
        const handle = await open(temporary, "wx", 0o600);
        try { await handle.writeFile(bytes); await handle.sync(); }
        finally { await handle.close(); }
        try { await link(temporary, destination); }
        catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          const existing = await boundedRead(destination, MAX_GUIDE_VISUAL_BYTES);
          if (!existing?.equals(bytes)) throw new Error(`Visuel immuable en conflit : ${assetId}`);
        }
      } finally { await rm(temporary, { force: true }); }
    }
    await attachGuideLearning(gameId, before.updatedAt, pack);
    return summary;
  } finally {
    // En cas d'échec, des fichiers immuables éventuellement copiés
    // restent privés et non référencés ; ne jamais supprimer une copie
    // possiblement utilisée par un autre import de guide.
    await lock.close();
    await rm(lockPath, { force: true });
  }
}


/** Procédure locale explicite, dry-run puis confirmation de la cible et de
 * sa version. Les WebP immuables sont gardés pour sauvegarde/réinstallation. */
export async function detachLearningPack(gameId: string, options: ImportOptions = {}) {
  const before = await getRulesGuideWithConsultationRevision(gameId);
  if (!before?.guide.apprentissageV1) throw new Error("Aucun parcours pédagogique installé.");
  const guideSha256 = hash(JSON.stringify(before.guide));
  const revision = before.updatedAt.toISOString();
  const confirmTarget = before.guide.jeu.nom + " | " + (before.guide.jeu.editionConnue ?? "non renseignée");
  const summary = { jeu: before.guide.jeu.nom, editionGuide: before.guide.jeu.editionConnue, confirmTarget,
    version: before.guide.apprentissageV1.version, guideSha256, revision, detache: !!options.apply };
  if (!options.apply) return summary;
  if (options.expectGuide !== guideSha256 || options.expectRevision !== revision || options.confirmTarget !== confirmTarget)
    throw new Error("Détachement refusé : confirmer le SHA, la révision et la cible du dry-run.");
  await detachGuideLearning(gameId, before.updatedAt);
  return summary;
}
