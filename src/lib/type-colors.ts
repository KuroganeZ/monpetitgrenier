// Couleurs stables pour les tags / types de jeux.
//
// Une couleur est attribuée par CATÉGORIE (TYPE / MECHANIC / STYLE /
// THEME) — tous les tags d'une même catégorie ont la même teinte. Ça
// permet d'identifier visuellement la catégorie d'un tag d'un coup
// d'œil.
//
// Mapping :
//   - TYPE     → mustard  (Type de jeu : Deckbuilding, Eurogame…)
//   - MECHANIC → ardoise  (Mécaniques : Pose d'ouvriers, Enchères…)
//   - STYLE    → sapin    (Ambiance : Coopératif, Familial…)
//   - THEME    → prune    (Univers : Fantasy, SF, Horreur…)

import { GameTypeCategory } from "@prisma/client";

const COLORS: Record<GameTypeCategory, string> = {
  TYPE: "bg-mustard-100 text-mustard-800 dark:bg-mustard-300/15 dark:text-mustard-200",
  MECHANIC: "bg-ardoise-100 text-ardoise-800 dark:bg-ardoise-300/15 dark:text-ardoise-200",
  STYLE: "bg-sapin-100 text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-200",
  THEME: "bg-prune-100 text-prune-800 dark:bg-prune-300/15 dark:text-prune-200",
};

/** Retourne les classes Tailwind pour le badge d'un tag, selon sa catégorie. */
export function typeColorClasses(category: GameTypeCategory): string {
  return COLORS[category];
}
