// Construction des URL d'un guide des règles.
//
// Le même guide est servi à deux endroits — fiche propriétaire
// (/library/[id]/guide) et fiche invité de soirée
// (/n/[shareCode]/jeux/[gameId]/guide) : les composants ne connaissent que
// `base`, jamais la route.

import type { RulesGuide } from "@/lib/validation/rules-guide";

export type GuideLinks = {
  /** Préfixe des pages du guide, sans slash final. */
  base: string;
  /** Titres des fiches par id (libellé des liens [[id]] sans libellé). */
  titles: Record<string, string>;
  /** In qualified consultation, an unverified target must not be a link. */
  restrictToTitles?: boolean;
  hideUnavailableLabels?: boolean;
  searchQuery?: string;
  returnOrigin?: "intro" | "griotte" | "partie";
};

export function makeGuideLinks(base: string, guide: RulesGuide, searchQuery?: string): GuideLinks {
  return {
    base,
    titles: Object.fromEntries(guide.fiches.map((f) => [f.id, f.titre])),
    searchQuery,
  };
}

/** Onglet d'une fiche : l'essentiel (par défaut), le détail, l'exemple. */
export type FicheTab = "essentiel" | "detail" | "exemple";

export function ficheHref(
  links: GuideLinks,
  id: string,
  opts: { parcours?: boolean; detail?: boolean; vue?: FicheTab; searchQuery?: string } = {},
): string {
  const sp = new URLSearchParams();
  if (opts.parcours) sp.set("parcours", "1");
  const searchQuery = opts.searchQuery ?? links.searchQuery;
  if (searchQuery) sp.set("retour", searchQuery);
  if (links.returnOrigin) sp.set("depuis", links.returnOrigin);
  const vue = opts.vue ?? (opts.detail ? "detail" : "essentiel");
  if (vue !== "essentiel") sp.set("vue", vue);
  const qs = sp.toString();
  return `${links.base}/fiche/${id}${qs ? `?${qs}` : ""}`;
}

/** L'adresse des résultats conserve le mode de consultation. */
export function searchHref(links: GuideLinks, query: string): string {
  const sp = new URLSearchParams({ q: query });
  if (links.returnOrigin === "partie") sp.set("depuis", "partie");
  return `${links.base}?${sp}`;
}

/** Les fiches d'un thème (une catégorie) du guide. */
export function themeHref(links: GuideLinks, catId: string): string {
  return `${links.base}/theme/${catId}`;
}

/** Un chapitre du chemin de Griotte. */
export function chapterHref(links: GuideLinks, chapterId: string): string {
  return `${links.base}/chemin/${chapterId}`;
}

/**
 * La clé de stockage (navigateur) de la progression sur le chemin d'un
 * guide : son adresse. Ici et pas dans chemin-progress.ts (client) : le
 * serveur la calcule aussi.
 */
export function cheminKey(base: string): string {
  return `mpg-chemin:${base}`;
}

/** Ancre d'un terme du lexique (stable tant que le terme ne change pas). */
export function lexiconAnchor(index: number): string {
  return `terme-${index}`;
}
