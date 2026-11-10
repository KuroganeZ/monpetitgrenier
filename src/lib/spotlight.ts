// Le jeu mis en avant en haut de la ludothèque (« Ce soir, on sort
// quoi ? »).
//
// Parmi les jeux qu'on pourrait sortir ce soir, on prend les mieux notés,
// et à note égale ceux qui dorment depuis le plus longtemps. Le choix
// tourne chaque jour dans ce petit groupe : la même boîte ne reste pas en
// vitrine tant qu'on n'y a pas joué, et deux visites le même jour montrent
// le même jeu.

export type SpotlightCandidate = {
  id: string;
  /** Ma note, de 1 à 10 ; null si le jeu n'est pas noté. */
  rating: number | null;
  /** Dernière partie ; null si le jeu n'est jamais sorti. */
  lastPlayedAt: Date | null;
};

const DAY_MS = 86_400_000;

export function pickSpotlight<T extends SpotlightCandidate>(
  candidates: T[],
  today: Date,
  poolSize = 5,
): T | null {
  if (candidates.length === 0) return null;
  const pool = [...candidates]
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) ||
        (a.lastPlayedAt?.getTime() ?? 0) - (b.lastPlayedAt?.getTime() ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, poolSize);
  const day = Math.floor(today.getTime() / DAY_MS);
  return pool[day % pool.length];
}
