// Import local volontaire d'un supplément privé, en lecture seule par
// défaut. Exécution : NODE_OPTIONS=--conditions=react-server npx tsx
// scripts/import-guide-learning.ts <gameId> <dossier> [--apply]
import { db } from "@/lib/db";
import { importGuideLearning, detachLearningPack } from "@/server/guide-learning-assets";

async function main() {
  const [gameId, folder, ...flags] = process.argv.slice(2);
  if (!gameId || !folder || flags.some(flag => flag !== "--apply" && !/^--(expect-guide|expect-pack|expect-manifest|expect-revision|confirm-target)=.+$/.test(flag)))
    throw new Error("Usage : <gameId> <dossier-prive> [--apply --expect-guide=SHA --expect-pack=SHA --expect-manifest=SHA --expect-revision=ISO [--confirm-target=…]]");
  const value = (name: string) => flags.find(flag => flag.startsWith(name + "="))?.slice(name.length + 1);
  const options = {
    apply: flags.includes("--apply"),
    expectGuide: value("--expect-guide"),
    expectPack: value("--expect-pack"),
    expectManifest: value("--expect-manifest"),
    expectRevision: value("--expect-revision"),
    confirmTarget: value("--confirm-target"),
  };
  console.log(JSON.stringify(await (folder === "--detach" ? detachLearningPack(gameId, options) : importGuideLearning(gameId, folder, options)), null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Import impossible."); process.exitCode = 1; })
  .finally(() => db.$disconnect());
