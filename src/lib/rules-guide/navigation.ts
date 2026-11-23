// Navigation dans un guide des règles — logique pure.
//
// Les deux usages (découvrir / consulter) affichent les MÊMES fiches ; seul
// l'enchaînement change. Le parcours de découverte est l'ordre pédagogique
// déclaré dans parcoursDecouverte, regroupé par module : on suit les étapes
// d'un module de bout en bout.

import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";

const DEFAULT_MODULE = "base";

/** Fiches du parcours, aplaties, par module (ordre de déclaration). */
export function discoveryPaths(guide: RulesGuide): Map<string, string[]> {
  const paths = new Map<string, string[]>();
  for (const step of guide.parcoursDecouverte) {
    const mod = step.module ?? DEFAULT_MODULE;
    const list = paths.get(mod) ?? [];
    for (const id of step.fiches) if (!list.includes(id)) list.push(id);
    paths.set(mod, list);
  }
  return paths;
}

export type DiscoveryPosition = {
  moduleId: string;
  index: number; // 0-based
  total: number;
  prev: string | null;
  next: string | null;
};

/** Position d'une fiche dans son parcours, ou null si hors parcours. */
export function discoveryPosition(
  guide: RulesGuide,
  ficheId: string,
): DiscoveryPosition | null {
  for (const [moduleId, ids] of discoveryPaths(guide)) {
    const index = ids.indexOf(ficheId);
    if (index >= 0) {
      return {
        moduleId,
        index,
        total: ids.length,
        prev: index > 0 ? ids[index - 1] : null,
        next: index < ids.length - 1 ? ids[index + 1] : null,
      };
    }
  }
  return null;
}

/** Module d'une fiche (via sa catégorie). */
export function moduleOfFiche(guide: RulesGuide, fiche: GuideFiche) {
  const cat = guide.categories.find((c) => c.id === fiche.cat);
  const moduleId = cat?.module ?? DEFAULT_MODULE;
  return guide.modules.find((m) => m.id === moduleId) ?? null;
}

/**
 * Catégories groupées par module, chacune avec ses fiches (ordre du
 * fichier). Les catégories vides sont omises.
 */
export function themesByModule(guide: RulesGuide) {
  const groups: {
    module: RulesGuide["modules"][number] | null;
    categories: { category: RulesGuide["categories"][number]; fiches: GuideFiche[] }[];
  }[] = [];

  const moduleIds = guide.modules.length
    ? guide.modules.map((m) => m.id)
    : [DEFAULT_MODULE];
  for (const moduleId of moduleIds) {
    const categories = guide.categories
      .filter((c) => (c.module ?? DEFAULT_MODULE) === moduleId)
      .map((category) => ({
        category,
        fiches: guide.fiches.filter((f) => f.cat === category.id),
      }))
      .filter((c) => c.fiches.length > 0);
    if (categories.length > 0) {
      groups.push({
        module: guide.modules.find((m) => m.id === moduleId) ?? null,
        categories,
      });
    }
  }
  return groups;
}
