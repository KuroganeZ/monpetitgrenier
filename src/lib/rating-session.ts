// La séance de tri — logique pure : dans quel ordre proposer les jeux à
// noter.
//
// On note mieux un jeu qu'on a joué : ceux qui ont des parties d'abord
// (les plus joués en tête), puis ceux joués « avant le journal », puis
// les jamais sortis. À égalité, l'ordre alphabétique.

export type RatingCandidate = {
  id: string;
  name: string;
  playCount: number;
  playedBefore: boolean;
};

export function ratingQueue<T extends RatingCandidate>(games: T[]): T[] {
  const rank = (g: RatingCandidate) => (g.playCount > 0 ? 0 : g.playedBefore ? 1 : 2);
  return [...games].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      b.playCount - a.playCount ||
      a.name.localeCompare(b.name, "fr"),
  );
}
