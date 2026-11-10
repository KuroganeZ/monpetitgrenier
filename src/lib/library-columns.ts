// Colonnes du tableau de la ludothèque, au choix du propriétaire.
//
// La colonne « Jeu » est toujours là : c'est elle qu'on lit et qu'on
// touche pour ouvrir la fiche. Les autres se cochent dans le panneau
// « Colonnes » ; le choix est gardé dans un cookie (cf.
// library-columns-cookie.ts), donc par appareil : un téléphone n'affiche
// pas autant de colonnes qu'un écran d'ordinateur.
//
// Logique pure, testée : le cookie peut contenir n'importe quoi (ancienne
// version, colonne disparue, modification à la main).

import type { LibrarySort } from "@/lib/library-filters";

export const LIBRARY_COLUMNS = [
  { id: "joueurs", label: "Joueurs", widthRem: 5 },
  { id: "duree", label: "Durée", widthRem: 6.5 },
  { id: "complexite", label: "Complexité", widthRem: 7 },
  { id: "age", label: "Âge", widthRem: 4.5 },
  { id: "tags", label: "Tags", widthRem: 14 },
  { id: "note", label: "Note", widthRem: 4.5 },
  { id: "bgg", label: "Note BGG", widthRem: 6 },
  { id: "parties", label: "Parties", widthRem: 5 },
  { id: "derniere", label: "Dernière partie", widthRem: 9 },
  { id: "prix", label: "Prix", widthRem: 5.5 },
  { id: "rangement", label: "Rangement", widthRem: 9 },
] as const;

export type LibraryColumn = (typeof LIBRARY_COLUMNS)[number]["id"];

/**
 * Le tri qu'on obtient en cliquant sur l'en-tête d'une colonne. Les tags
 * n'en ont pas : un jeu en a plusieurs. « Dernière partie » met les
 * oubliés d'abord, comme le tri du même nom.
 */
export const COLUMN_SORTS: Partial<Record<LibraryColumn, LibrarySort>> = {
  joueurs: "joueurs",
  duree: "duree",
  complexite: "complexite",
  age: "age",
  note: "note",
  bgg: "bgg",
  parties: "parties",
  derniere: "dormance",
  prix: "prix",
  rangement: "rangement",
};

export const LIBRARY_COLUMN_IDS = LIBRARY_COLUMNS.map((c) => c.id) as [
  LibraryColumn,
  ...LibraryColumn[],
];

/** Les colonnes du tableau tel qu'il était avant d'être personnalisable. */
export const DEFAULT_LIBRARY_COLUMNS: LibraryColumn[] = [
  "joueurs",
  "duree",
  "complexite",
  "tags",
  "note",
];

/** Largeur minimale de la colonne « Jeu », en rem. */
export const NAME_COLUMN_MIN_REM = 11;

/**
 * Lit la valeur du cookie (« joueurs,note,prix »).
 *
 * - absent → les colonnes par défaut ;
 * - vide → aucune colonne en plus de « Jeu » (choix assumé) ;
 * - les identifiants inconnus sont ignorés, les doublons retirés, et
 *   l'ordre est toujours celui de LIBRARY_COLUMNS : le tableau ne change
 *   pas de disposition selon l'ordre où l'on a coché.
 */
export function parseLibraryColumns(raw: string | undefined): LibraryColumn[] {
  if (raw === undefined) return [...DEFAULT_LIBRARY_COLUMNS];
  const wanted = new Set(raw.split(",").map((s) => s.trim()));
  return LIBRARY_COLUMN_IDS.filter((id) => wanted.has(id));
}

/** Valeur à écrire dans le cookie, dans l'ordre canonique. */
export function serializeLibraryColumns(columns: LibraryColumn[]): string {
  const set = new Set(columns);
  return LIBRARY_COLUMN_IDS.filter((id) => set.has(id)).join(",");
}

/**
 * Largeur minimale du tableau, en rem : au-delà de l'écran, il défile
 * de côté dans son cadre plutôt que d'écraser les colonnes.
 */
export function libraryTableMinWidthRem(columns: LibraryColumn[]): number {
  return LIBRARY_COLUMNS.filter((c) => columns.includes(c.id)).reduce(
    (sum, c) => sum + c.widthRem,
    NAME_COLUMN_MIN_REM,
  );
}
