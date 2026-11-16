// Les « envies » de l'accueil : des raccourcis vers la ludothèque déjà
// filtrée (« En 30 min », « À 2 », « Envie de réfléchir », « Contrôle de
// zone »…). Logique pure : chaque envie n'est qu'un libellé et quelques
// filtres posés sur ceux de la bibliothèque (lib/library-filters).
//
// Deux familles :
//   - les envies fixes (durée, nombre de joueurs, complexité, note) ;
//   - les mécaniques et styles les plus présents dans la collection : ce
//     sont tes tags, donc les raccourcis suivent ce que tu possèdes.
// Une envie qui ne mène à aucun jeu n'est pas proposée.

import {
  applyLibraryFilters,
  type FilterableGame,
  type LibraryFilterValues,
} from "@/lib/library-filters";

/** Ce qu'une envie change aux filtres de la bibliothèque. */
type EnvieFilters = Partial<
  Pick<
    LibraryFilterValues,
    | "players"
    | "maxDuration"
    | "maxComplexity"
    | "minComplexity"
    | "minRating"
    | "typeIds"
  >
>;

export type Envie = {
  key: string;
  label: string;
  emoji: string | null;
  filters: EnvieFilters;
};

/** Les envies fixes, dans l'ordre où elles s'affichent. */
export const FIXED_ENVIES: Envie[] = [
  { key: "30min", label: "En 30 min", emoji: "⏱️", filters: { maxDuration: 30 } },
  { key: "a2", label: "À 2", emoji: "👥", filters: { players: 2 } },
  { key: "solo", label: "En solo", emoji: "🧍", filters: { players: 1 } },
  { key: "tablee", label: "Grande tablée", emoji: "🎉", filters: { players: 6 } },
  {
    key: "reflechir",
    label: "Envie de réfléchir",
    emoji: "🧠",
    filters: { minComplexity: 3 },
  },
  { key: "leger", label: "Léger", emoji: "🪶", filters: { maxComplexity: 2 } },
  { key: "preferes", label: "Nos préférés", emoji: "⭐", filters: { minRating: 4 } },
];

/** Combien de tags de la collection deviennent des envies. */
export const TAG_ENVIES_MAX = 5;
/** Un tag porté par un seul jeu ne fait pas une liste. */
const TAG_ENVIE_MIN_GAMES = 2;

export type EnvieTag = {
  id: string;
  name: string;
  emoji: string | null;
  category: "TYPE" | "MECHANIC" | "STYLE" | "THEME";
};

/** Les filtres de la bibliothèque une fois l'envie choisie. */
export function envieFilters(
  base: LibraryFilterValues,
  envie: Envie,
): LibraryFilterValues {
  // Une envie sert à choisir un jeu à sortir : la collection, sans les
  // extensions (une extension seule ne se joue pas).
  return { ...base, ...envie.filters, status: "owned", hideExtensions: true };
}

export type EnvieChoice = Envie & {
  /** Nombre de jeux derrière le raccourci. */
  count: number;
  /** Les filtres à écrire dans l'adresse (cf. libraryHref). */
  target: LibraryFilterValues;
};

/**
 * Les envies à proposer : les fixes, puis les mécaniques et styles les
 * plus présents dans la collection. Celles qui ne mènent à aucun jeu
 * sont écartées.
 */
export function buildEnvies(
  games: FilterableGame[],
  tags: EnvieTag[],
  base: LibraryFilterValues,
): EnvieChoice[] {
  const count = (envie: Envie) => {
    const target = envieFilters(base, envie);
    return { ...envie, target, count: applyLibraryFilters(games, target).length };
  };

  const fixed = FIXED_ENVIES.map(count).filter((e) => e.count > 0);

  const fromTags = tags
    .filter((t) => t.category === "MECHANIC" || t.category === "STYLE")
    .map((t) =>
      count({
        key: `tag-${t.id}`,
        label: t.name,
        emoji: t.emoji,
        filters: { typeIds: [t.id] },
      }),
    )
    .filter((e) => e.count >= TAG_ENVIE_MIN_GAMES)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"))
    .slice(0, TAG_ENVIES_MAX);

  return [...fixed, ...fromTags];
}
