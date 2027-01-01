// Only the owner-library HTML and private PDF paths are classifiable.
// No arbitrary URL, decoded slash, traversal, raw asset, or future route.
export const OFFLINE_POLICY = "classified-v1";
export type OfflineTarget = { kind: "game" | "pdf"; id: string };
export function offlineTarget(path: string): OfflineTarget | null {
  if (path.length > 512 || !/^[a-zA-Z0-9/_-]+$/.test(path)) return null;
  const game = /^\/library\/([a-zA-Z0-9_-]+)(?:\/guide(?:\/(?:partie|decouvrir|lexique|sources|demarrer|comparer|(?:fiche|theme|chemin)\/[a-zA-Z0-9_-]+))?)?$/.exec(path);
  if (game && game[1] !== "new") return {kind:"game",id:game[1]};
  const pdf = /^\/livrets\/([a-zA-Z0-9_-]+)$/.exec(path);
  return pdf ? {kind:"pdf",id:pdf[1]} : null;
}
