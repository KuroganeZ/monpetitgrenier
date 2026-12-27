// Derniers guides consultés sur cet appareil, sans collecte ni écriture
// serveur. Les identifiants n'élargissent jamais le catalogue autorisé.
export const GUIDE_RECENTS_KEY = "mpg:griotte:recents";
const MAX = 8;

export function guideIdFromPath(path: string): string | null {
  if (/\/guide\/(?:importer|partager)(?:\/|$)/.test(path)) return null;
  return /^\/library\/(?!new\/)([^/]+)\/guide(?:\/|$)/.exec(path)?.[1] ?? null;
}

export function parseGuideRecents(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 120))].slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberGuide(id: string, previous: string[]): string[] {
  return [id, ...previous.filter(item => item !== id)].slice(0, MAX);
}

export function recentAvailableGuides<T extends { id: string }>(known: T[], visits: string[], limit = 4): T[] {
  const available = new Map(known.map(game => [game.id, game]));
  return visits.flatMap(id => {
    const game = available.get(id);
    return game ? [game] : [];
  }).slice(0, limit);
}
