// Phrases du carnet d'amis — logique pure, testée.

export type PlayerCounts = {
  playCount: number;
  winCount: number;
};

/** « 12 parties · 4 victoires », ou « Pas encore de partie ». */
export function playerCountsLine({
  playCount,
  winCount,
}: PlayerCounts): string {
  if (playCount === 0) return "Pas encore de partie";
  const parties = `${playCount} partie${playCount > 1 ? "s" : ""}`;
  if (winCount === 0) return parties;
  return `${parties} · ${winCount} victoire${winCount > 1 ? "s" : ""}`;
}

/**
 * Part des victoires, arrondie, ou null quand elle ne veut rien dire.
 *
 * En dessous de trois parties, « 100 % de victoires » après une seule
 * partie est vrai et trompeur à la fois : on ne l'affiche pas.
 */
export function winRate({ playCount, winCount }: PlayerCounts): number | null {
  if (playCount < 3) return null;
  return Math.round((winCount / playCount) * 100);
}

/**
 * Pourquoi une fusion est refusée, ou null si elle peut se faire.
 *
 * Deux fiches qui ont un score sur la MÊME partie ne sont pas un doublon :
 * ce sont deux personnes qui étaient à la même table. Les fusionner
 * écraserait l'un des deux scores — et la contrainte (partie, joueur) le
 * refuserait de toute façon, avec un message illisible.
 */
export function mergeBlocker(
  sourceName: string,
  targetName: string,
  sharedPlays: number,
): string | null {
  if (sharedPlays === 0) return null;
  const fois = sharedPlays === 1 ? "une partie" : `${sharedPlays} parties`;
  return `${sourceName} et ${targetName} ont joué ${fois} ensemble : ce sont deux personnes différentes.`;
}

export type FriendGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  plays: number;
  wins: number;
};

/**
 * Ses jeux, du plus joué au moins joué ; à égalité, celui où il gagne le
 * plus. Une partie par score : un ami n'a qu'un score par partie.
 */
export function friendGames(
  scores: {
    won: boolean;
    game: Omit<FriendGame, "plays" | "wins">;
  }[],
): FriendGame[] {
  const byGame = new Map<string, FriendGame>();
  for (const { won, game } of scores) {
    const entry = byGame.get(game.id) ?? { ...game, plays: 0, wins: 0 };
    entry.plays += 1;
    if (won) entry.wins += 1;
    byGame.set(game.id, entry);
  }
  return [...byGame.values()].sort(
    (a, b) =>
      b.plays - a.plays ||
      b.wins - a.wins ||
      a.name.localeCompare(b.name, "fr"),
  );
}

/**
 * Les jeux de la collection qu'il n'a jamais joués avec toi, tes mieux
 * notés d'abord : de quoi lui proposer quelque chose de neuf.
 */
export function neverTriedGames<
  G extends { id: string; rating: number | null; bggRating: number | null },
>(collection: G[], playedIds: Set<string>): G[] {
  return collection
    .filter((g) => !playedIds.has(g.id))
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) ||
        (b.bggRating ?? 0) - (a.bggRating ?? 0),
    );
}
