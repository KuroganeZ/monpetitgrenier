// Textes des opérations en lot de la ludothèque (sélection multiple).
// Logique pure, testée dans bulk.test.ts.

/** « 1 jeu » / « 3 jeux ». */
export function countGames(n: number): string {
  return `${n} jeu${n > 1 ? "x" : ""}`;
}

/** Accord simple : « marqué » / « marqués ». */
export function plural(n: number, word: string): string {
  return n > 1 ? `${word}s` : word;
}

/**
 * Le bilan affiché après une action en lot : ce qui a été fait, et ce
 * qui a été laissé de côté (la raison est la même pour tous ; chaque
 * phrase reçoit le nombre pour s'accorder).
 *
 *   « 12 jeux marqués déjà joués · 2 jeux laissés de côté (en wishlist) »
 */
export function describeBulkResult(
  result: { updated: number; skipped: number },
  done: (n: number) => string,
  skipped: (n: number) => string,
): string {
  const parts: string[] = [];
  parts.push(result.updated > 0 ? done(result.updated) : "Rien n'a changé");
  if (result.skipped > 0) parts.push(skipped(result.skipped));
  return parts.join(" · ");
}
