// Phrases du carnet d'amis — logique pure, testée.

export type PlayerCounts = {
  playCount: number;
  winCount: number;
};

/** « 12 parties · 4 victoires », ou « Pas encore de partie ». */
export function playerCountsLine({ playCount, winCount }: PlayerCounts): string {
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
