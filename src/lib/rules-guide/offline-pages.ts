// Les pages d'un guide des règles à garder pour le hors ligne — logique
// pure. Le service worker (public/sw.js) les télécharge en fond, une à la
// fois, quand le propriétaire ouvre le guide ou une soirée qui a le jeu au
// programme (components/rules-guide/guide-offline.tsx).
//
// L'ordre compte : au-delà du plafond, ce qui sert le plus à la table passe
// d'abord — les pages d'entrée, les thèmes, l'essentiel de chaque fiche,
// le chemin, puis les onglets « détail » et « exemple ».

import type { RulesGuide } from "@/lib/validation/rules-guide";
import { learningPath } from "./path";

/** Au plus, par guide : de quoi couvrir un gros guide sans remplir le téléphone. */
export const MAX_OFFLINE_GUIDE_PAGES = 300;

export function guideOfflinePages(
  base: string,
  guide: RulesGuide,
  max = MAX_OFFLINE_GUIDE_PAGES,
): string[] {
  const fiche = (id: string, vue?: string) => `${base}/fiche/${id}${vue ? `?vue=${vue}` : ""}`;
  const pages = [
    base,
    `${base}/partie`,
    `${base}/decouvrir`,
    ...(guide.jeu.introduction ? [`${base}?griotte=1`] : []),
    `${base}/lexique`,
    `${base}/sources`,
    ...(guide.jeu.bienDemarrer ? [`${base}/demarrer`] : []),
    ...guide.categories.map((c) => `${base}/theme/${c.id}`),
    ...guide.fiches.map((f) => fiche(f.id)),
    ...learningPath(guide).map((c) => `${base}/chemin/${c.id}`),
    // Les onglets d'une fiche n'existent que s'ils ont du contenu.
    ...guide.fiches.filter((f) => f.detail.some((b) => b.t !== "ex")).map((f) => fiche(f.id, "detail")),
    ...guide.fiches.filter((f) => f.detail.some((b) => b.t === "ex")).map((f) => fiche(f.id, "exemple")),
  ];
  return [...new Set(pages)].slice(0, max);
}
