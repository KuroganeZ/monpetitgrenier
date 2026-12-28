/** Rangs de compétition (1, 2, 2, 4), sur une liste déjà triée par
 * les compteurs métier. Aucun tri ni calcul de victoire supplémentaire. */
export function competitionRanks<T>(entries: readonly T[], equal: (a: T, b: T) => boolean) {
  let rank = 0;
  return entries.map((entry, index) => {
    if (!index || !equal(entry, entries[index - 1])) rank = index + 1;
    return { entry, rank };
  });
}

/** Une case de podium peut porter deux joueurs à égalité. Ne jamais
 * en choisir un arbitrairement, ni inventer un rang absent. Une grande
 * égalité est plus lisible dans le classement complet. */
export function podiumGroups<T>(ranked: readonly { entry: T; rank: number }[]) {
  const groups = [2, 1, 3].map(rank => ({
    rank,
    entries: ranked.filter(row => row.rank === rank).map(row => row.entry),
  }));
  return groups.every(g => g.entries.length > 0 && g.entries.length <= 2) ? groups : null;
}
