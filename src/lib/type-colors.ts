// Couleurs stables pour les tags / types de jeux.
//
// Une couleur est attribuée par CATÉGORIE (TYPE / MECHANIC / STYLE /
// THEME) — tous les tags d'une même catégorie ont la même teinte. Ça
// permet d'identifier visuellement la catégorie d'un tag d'un coup
// d'œil. La couleur ne dit rien d'autre : pas de teinte par tag.
//
// Mapping :
//   - TYPE     → mustard  (Type de jeu : Deckbuilding, Eurogame…)
//   - MECHANIC → ardoise  (Mécaniques : Pose d'ouvriers, Enchères…)
//   - STYLE    → sapin    (Ambiance : Coopératif, Familial…)
//   - THEME    → prune    (Univers : Fantasy, SF, Horreur…)
//
// Intensité : fond 200, texte 950 et liseré 300, dans les DEUX thèmes.
// Comme les cartes de jeu, qui restent en papier clair la nuit, un tag
// garde sa pilule claire en sombre : l'ancien voile 300/15 y était
// presque invisible, et un aplat foncé se confondait avec le fond bleu
// nuit (l'ardoise surtout). Contraste texte/fond mesuré sur les quatre
// teintes : 11,8:1 au moins. Sapin et ardoise restent proches
// pour un œil daltonien : l'emoji et le libellé accompagnent toujours la
// teinte, qui n'est jamais seule à porter l'information.
//
// Forme : une pilule à liseré fin. L'aplat franc cerné d'encre est
// réservé aux jetons des joueurs (components/player/player-avatar.tsx).

import { GameTypeCategory } from "@prisma/client";

const COLORS: Record<GameTypeCategory, string> = {
  TYPE: "border-mustard-300 bg-mustard-200 text-mustard-950",
  MECHANIC: "border-ardoise-300 bg-ardoise-200 text-ardoise-950",
  STYLE: "border-sapin-300 bg-sapin-200 text-sapin-950",
  THEME: "border-prune-300 bg-prune-200 text-prune-950",
};

/**
 * La même teinte, un cran plus douce en clair : pour une pastille d'envie
 * au repos (accueil), plus grande qu'un tag, où le fond 200 pèserait trop.
 * En sombre elle prend le fond 200, pour ressortir sur le bleu nuit.
 */
const SOFT_COLORS: Record<GameTypeCategory, string> = {
  TYPE: "border-mustard-300 bg-mustard-100 text-mustard-950 hover:bg-mustard-200 dark:bg-mustard-200 dark:hover:bg-mustard-300",
  MECHANIC: "border-ardoise-300 bg-ardoise-100 text-ardoise-950 hover:bg-ardoise-200 dark:bg-ardoise-200 dark:hover:bg-ardoise-300",
  STYLE: "border-sapin-300 bg-sapin-100 text-sapin-950 hover:bg-sapin-200 dark:bg-sapin-200 dark:hover:bg-sapin-300",
  THEME: "border-prune-300 bg-prune-100 text-prune-950 hover:bg-prune-200 dark:bg-prune-200 dark:hover:bg-prune-300",
};

/** Les classes d'une pastille d'envie teintée selon la catégorie du tag. */
export function typeSoftColorClasses(category: GameTypeCategory): string {
  return SOFT_COLORS[category];
}

/** Retourne les classes Tailwind pour le badge d'un tag, selon sa catégorie. */
export function typeColorClasses(category: GameTypeCategory): string {
  return COLORS[category];
}
