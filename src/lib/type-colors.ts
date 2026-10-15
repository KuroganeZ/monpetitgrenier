// Couleurs stables pour les tags / types de jeux.
//
// Une couleur est attribuée par CATÉGORIE (TYPE / MECHANIC / STYLE /
// THEME) — tous les tags d'une même catégorie ont la même teinte. Ça
// permet d'identifier visuellement la catégorie d'un tag d'un coup
// d'œil.
//
// Mapping :
//   - TYPE     → amber  (Type de jeu : Deckbuilding, Eurogame…)
//   - MECHANIC → sky    (Mécaniques : Pose d'ouvriers, Enchères…)
//   - STYLE    → emerald (Ambiance : Coopératif, Familial…)
//   - THEME    → violet (Univers : Fantasy, SF, Horreur…)

import { GameTypeCategory } from "@prisma/client";

const COLORS: Record<GameTypeCategory, string> = {
  TYPE: "bg-mustard-100 text-mustard-800 dark:bg-mustard-950 dark:text-mustard-200",
  MECHANIC: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  STYLE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  THEME: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
};

/** Retourne les classes Tailwind pour le badge d'un tag, selon sa catégorie. */
export function typeColorClasses(category: GameTypeCategory): string {
  return COLORS[category];
}
