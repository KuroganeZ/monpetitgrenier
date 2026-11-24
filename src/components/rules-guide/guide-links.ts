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
};

export function makeGuideLinks(base: string, guide: RulesGuide): GuideLinks {
  return {
    base,
    titles: Object.fromEntries(guide.fiches.map((f) => [f.id, f.titre])),
  };
}

export function ficheHref(
  links: GuideLinks,
  id: string,
  opts: { parcours?: boolean; detail?: boolean } = {},
): string {
  const sp = new URLSearchParams();
  if (opts.parcours) sp.set("parcours", "1");
  if (opts.detail) sp.set("detail", "1");
  const qs = sp.toString();
  return `${links.base}/fiche/${id}${qs ? `?${qs}` : ""}`;
}

/** Les fiches d'un thème (une catégorie) du guide. */
export function themeHref(links: GuideLinks, catId: string): string {
  return `${links.base}/theme/${catId}`;
}

/** Ancre d'un terme du lexique (stable tant que le terme ne change pas). */
export function lexiconAnchor(index: number): string {
  return `terme-${index}`;
}
