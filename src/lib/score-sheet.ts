// La feuille de score guidée — logique pure.
//
// Quand le guide des règles d'un jeu donne son décompte (jeu.decompte : les
// catégories de points, dans l'ordre du livret), la saisie d'une partie
// propose une « Feuille de score » : une case par catégorie et par joueur,
// le total calculé tout seul. Seuls les totaux sont reportés dans le
// formulaire de la partie : le détail ne s'enregistre pas.

/** Les cases d'un joueur : catégorie → ce qui a été tapé ("" = rien). */
export type SheetCells = Record<string, string>;

/** Les cases de tous les joueurs, par clé de ligne du formulaire. */
export type SheetValues = Record<string, SheetCells>;

/** Ce qu'on garde d'une case tapée : un entier, signe moins compris. */
export function cleanCell(input: string): string {
  const negative = input.trim().startsWith("-");
  const digits = input.replace(/\D/g, "").slice(0, 6);
  return negative ? `-${digits}` : digits;
}

/** Le total d'un joueur : la somme des cases remplies (une case vide ou « - » vaut 0). */
export function sheetTotal(cells: SheetCells | undefined, categoryIds: string[]): number {
  let total = 0;
  for (const id of categoryIds) {
    const n = Number.parseInt(cells?.[id] ?? "", 10);
    if (Number.isFinite(n)) total += n;
  }
  return total;
}

/** Les totaux de tous les joueurs, par clé de ligne. */
export function sheetTotals(
  values: SheetValues,
  playerKeys: string[],
  categoryIds: string[],
): Record<string, number> {
  return Object.fromEntries(playerKeys.map((key) => [key, sheetTotal(values[key], categoryIds)]));
}
