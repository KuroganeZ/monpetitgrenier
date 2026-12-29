// Tests hors NAS et hors base de données. Le test du CLI utilise exactement
// le mode node -e transporté en prod, avant le déploiement d'une image.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");
const { execFileSync } = require("node:child_process");
const { manifest, assetName } = require("./backup-assets-manifest.cjs");
const source = fs.readFileSync(path.join(__dirname, "backup-assets-manifest.cjs"), "utf8");

const bytes = Buffer.from("synthetic private asset");
const hash = crypto.createHash("sha256").update(bytes).digest("hex");
const name = assetName("game-test", "v1", "piece");
const ref = {
  type: "guide", gameId: "game-test",
  pack: { version: "v1", configurations: [
    { materiel: [{ visuels: [{ assetId: "piece" }] }], etapes: [{ visuels: [{ assetId: "piece" }] }] }
  ] }
};
const input = (...refs) => Readable.from([refs.map(r => JSON.stringify(r)).join("\n")]);
async function fixture(t) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "mpg-manifest-test-"));
  t.after(() => fsp.rm(dir, { recursive: true, force: true }));
  return dir;
}

test("manifest: mêmes noms immuables que l'application, dédoublonnés et hashés", async t => {
  const dir = await fixture(t);
  const known = "guide-" + crypto.createHash("sha256").update('["game-test","v1","piece"]').digest("hex") + ".webp";
  assert.equal(name, known);
  await fsp.writeFile(path.join(dir, name), bytes, { mode: 0o600 });
  await fsp.writeFile(path.join(dir, "rulebook.pdf"), bytes);
  await fsp.writeFile(path.join(dir, "older.pdf"), bytes);
  await fsp.writeFile(path.join(dir, "secret.txt"), "not included");
  const entries = await manifest(dir, input(ref, { type: "pdf", name: "rulebook.pdf", bytes: bytes.length }));
  assert.deepEqual(entries, [name, "older.pdf", "rulebook.pdf"].sort().map(n => ({name:n, bytes:bytes.length, sha256:hash})));
});

test("manifest: référence WebP absente du dump = échec même avec autres fichiers présents", async t => {
  const dir = await fixture(t);
  await fsp.writeFile(path.join(dir, "older.pdf"), bytes);
  await assert.rejects(manifest(dir, input(ref)), /absent du stockage/);
});

test("manifest: PDF référencé, taille incompatible = échec", async t => {
  const dir = await fixture(t);
  await fsp.writeFile(path.join(dir, "rulebook.pdf"), bytes);
  await assert.rejects(manifest(dir, input({type:"pdf", name:"rulebook.pdf", bytes:1})), /Taille du livret différente/);
});

test("manifest: stockage vide autorisé seulement sans références", async t => {
  const dir = await fixture(t);
  assert.deepEqual(await manifest(dir, input()), []);
  await assert.rejects(manifest(dir, input({type:"pdf",name:"rulebook.pdf",bytes:1})), /absent du stockage/);
});

test("manifest: noms traversants, références invalides, WebP vides et trop grands refusés", async t => {
  const dir = await fixture(t);
  await assert.rejects(manifest(dir, input({type:"pdf",name:"../outside.pdf",bytes:1})), /Référence PDF invalide/);
  await assert.rejects(manifest(dir, input({...ref,pack:{version:"../escape",configurations:[]}})), /parcours invalide/);
  await fsp.writeFile(path.join(dir, name), Buffer.alloc(0));
  await assert.rejects(manifest(dir, input(ref)), /vide/);
  await fsp.writeFile(path.join(dir, name), Buffer.alloc(8*1024*1024+1));
  await assert.rejects(manifest(dir, input(ref)), /volumineux/);
});

test("manifest: un lien symbolique n'est pas suivi", {skip: process.platform === "win32"}, async t => {
  const dir = await fixture(t);
  const target = path.join(dir,"outside.txt");
  await fsp.writeFile(target, bytes);
  await fsp.symlink(target,path.join(dir,name));
  await assert.rejects(manifest(dir,input(ref)), /non régulier/);
});

test("CLI réel node -e : manifeste puis export exact des bytes 0600", async t => {
  const dir = await fixture(t);
  await fsp.writeFile(path.join(dir,name),bytes,{mode:0o600});
  const env = {...process.env,RULEBOOKS_DIR:dir};
  const out = execFileSync(process.execPath,["-e",source,"--","manifest"],{env,input:JSON.stringify(ref)+"\n",encoding:"utf8"});
  assert.equal(out.trim().replace(/\r/g,""), "ASSET-COUNT=1\nASSET="+name+":"+bytes.length+":"+hash+"\nASSET-END=1");
  const exported = execFileSync(process.execPath,["-e",source,"--","export",name],{env});
  assert.deepEqual(exported,bytes);
  assert.throws(() => execFileSync(process.execPath,["-e",source,"--","export","../outside.txt"],{env,stdio:"pipe"}));
});
