// Les « envies » de l'accueil : des raccourcis vers la ludothèque déjà
// filtrée (« En 30 min », « À 2 », « Envie de réfléchir », « Contrôle de
// zone »…). Logique pure : chaque envie n'est qu'un libellé et quelques
// filtres posés sur ceux de la bibliothèque (lib/library-filters).
//
// Deux familles :
//   - les envies fixes (durée, nombre de joueurs, complexité, note) ;
//   - les mécaniques et styles les plus présents dans la collection : ce
//     sont tes tags, donc les raccourcis suivent ce que tu possèdes.
// Les envies se cumulent : « À 2 » puis « En 30 min » puis « Léger ». Un
// toucher en pose une, un second la retire. Une envie qui, ajoutée aux
// autres, ne mènerait à aucun jeu n'est pas proposée.
//
// Les chiffres sont honnêtes : une envie ne compte que les jeux dont on
// connaît la durée ou la complexité (knownOnly). Les autres sont des
// fiches à compléter (countIncomplete).

import { shortTagName } from "@/lib/tag-label";
import {
  applyLibraryFilters,
  isIncomplete,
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
  /**
   * Pour une envie qui est un tag : sa catégorie, qui lui donne sa teinte
   * (la même que partout ailleurs, cf. lib/type-colors.ts). Les envies
   * fixes n'en ont pas et restent sur papier neutre.
   */
  category?: EnvieTag["category"];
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

/** Vrai si les filtres en cours contiennent déjà cette envie. */
export function isEnvieActive(base: LibraryFilterValues, envie: Envie): boolean {
  const f = envie.filters;
  return (
    (f.players == null || base.players === f.players) &&
    (f.maxDuration == null || base.maxDuration === f.maxDuration) &&
    (f.maxComplexity == null || base.maxComplexity === f.maxComplexity) &&
    (f.minComplexity == null || base.minComplexity === f.minComplexity) &&
    (f.minRating == null || base.minRating === f.minRating) &&
    (f.typeIds ?? []).every((id) => base.typeIds.includes(id))
  );
}

/** Les filtres une fois l'envie ajoutée à ceux en cours. */
export function addEnvie(
  base: LibraryFilterValues,
  envie: Envie,
): LibraryFilterValues {
  const { typeIds = [], ...rest } = envie.filters;
  return {
    ...base,
    ...rest,
    typeIds: [...base.typeIds, ...typeIds.filter((id) => !base.typeIds.includes(id))],
    // Une envie sert à choisir un jeu à sortir : la collection, sans les
    // extensions (une extension seule ne se joue pas), et seulement les
    // jeux dont on connaît la durée et la complexité demandées.
    status: "owned",
    hideExtensions: true,
    knownOnly: true,
  };
}

/** Les filtres une fois l'envie retirée. */
export function removeEnvie(
  base: LibraryFilterValues,
  envie: Envie,
): LibraryFilterValues {
  const f = envie.filters;
  return {
    ...base,
    players: f.players != null ? null : base.players,
    maxDuration: f.maxDuration != null ? null : base.maxDuration,
    maxComplexity: f.maxComplexity != null ? null : base.maxComplexity,
    minComplexity: f.minComplexity != null ? null : base.minComplexity,
    minRating: f.minRating != null ? null : base.minRating,
    typeIds: base.typeIds.filter((id) => !(f.typeIds ?? []).includes(id)),
  };
}

export type EnvieChoice = Envie & {
  /** Déjà posée : un toucher la retire. */
  active: boolean;
  /** Nombre de jeux une fois l'envie posée (ou, active, le nombre actuel). */
  count: number;
  /** Les filtres à écrire dans l'adresse (cf. libraryHref). */
  target: LibraryFilterValues;
};

/**
 * Les envies à proposer, compte tenu des filtres en cours : les fixes,
 * puis les mécaniques et styles les plus présents. Une envie active mène
 * aux filtres sans elle ; une envie inactive, aux filtres avec elle — et
 * n'est proposée que s'il resterait au moins un jeu.
 */
export function buildEnvies(
  games: FilterableGame[],
  tags: EnvieTag[],
  base: LibraryFilterValues,
): EnvieChoice[] {
  const tagEnvies: Envie[] = tags
    .filter((t) => t.category === "MECHANIC" || t.category === "STYLE")
    .map((t) => ({
      key: `tag-${t.id}`,
      // Le nom court : « Gestion de main », pas sa traduction entre
      // parenthèses. Une pastille se lit d'un coup d'œil.
      label: shortTagName(t.name),
      emoji: t.emoji,
      filters: { typeIds: [t.id] },
      category: t.category,
    }));
  const all = [...FIXED_ENVIES, ...tagEnvies];
  const activeKeys = new Set(
    all.filter((e) => isEnvieActive(base, e)).map((e) => e.key),
  );

  const choice = (envie: Envie): EnvieChoice => {
    const active = activeKeys.has(envie.key);
    const withIt = active ? base : addEnvie(base, envie);
    let target = withIt;
    if (active) {
      target = removeEnvie(base, envie);
      // La dernière envie retirée : on rend la ludothèque entière.
      if (activeKeys.size === 1) {
        target = { ...target, status: "all", hideExtensions: false, knownOnly: false };
      }
    }
    return {
      ...envie,
      active,
      target,
      count: applyLibraryFilters(games, withIt).length,
    };
  };

  const fixed = FIXED_ENVIES.map(choice).filter((e) => e.active || e.count > 0);
  const fromTags = tagEnvies
    .map(choice)
    .filter((e) => e.active || e.count >= TAG_ENVIE_MIN_GAMES)
    .sort(
      (a, b) =>
        Number(b.active) - Number(a.active) ||
        b.count - a.count ||
        a.label.localeCompare(b.label, "fr"),
    );
  const activeTags = fromTags.filter((e) => e.active);
  const otherTags = fromTags
    .filter((e) => !e.active)
    .slice(0, Math.max(0, TAG_ENVIES_MAX - activeTags.length));

  return [...fixed, ...activeTags, ...otherTags];
}

/**
 * Les jeux de base de la collection que les envies ne peuvent pas
 * classer : sans durée ou sans complexité. À compléter sur leur fiche.
 */
export function countIncomplete(games: FilterableGame[]): number {
  return games.filter(
    (g) => !g.wishlist && g.parentGame == null && isIncomplete(g),
  ).length;
}
