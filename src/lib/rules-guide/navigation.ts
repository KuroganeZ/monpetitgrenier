// Navigation dans un guide des règles — logique pure.
//
// Les deux usages (découvrir / consulter) affichent les MÊMES fiches ; seul
// l'enchaînement change. Le parcours de découverte est l'ordre pédagogique
// déclaré dans parcoursDecouverte, regroupé par module : on suit les étapes
// d'un module de bout en bout.

import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { fold } from "./search";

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

/** « mise en place » / « setup », sans accents ni casse. */
const SETUP_RE = /mise[\s-]en[\s-]place|\bsetup\b/;

function normalize(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * La fiche « mise en place » du jeu de base, pour le raccourci « Prêt à
 * jouer » de la fiche jeu. Ordre de recherche :
 *   1. première fiche d'une catégorie de mise en place du module de base ;
 *   2. première fiche de mise en place, tous modules confondus ;
 *   3. première fiche dont le titre parle de mise en place.
 * null si le guide n'en a pas.
 */
export function findSetupFiche(guide: RulesGuide): GuideFiche | null {
  const setupCats = guide.categories.filter((c) =>
    SETUP_RE.test(normalize(`${c.id} ${c.titre}`)),
  );
  const inBase = setupCats.filter((c) => (c.module ?? DEFAULT_MODULE) === DEFAULT_MODULE);
  for (const cats of [inBase, setupCats]) {
    for (const cat of cats) {
      const fiche = guide.fiches.find((f) => f.cat === cat.id);
      if (fiche) return fiche;
    }
  }
  return guide.fiches.find((f) => SETUP_RE.test(normalize(f.titre))) ?? null;
}

/**
 * Les origines des fiches (jeu de base, extensions), dans l'ordre où elles
 * apparaissent, sans doublon (casse et accents ignorés). Prépare le futur
 * filtre « mes extensions » : la valeur stockée reste le texte du JSON.
 */
export function ficheOrigins(guide: RulesGuide): string[] {
  const seen = new Map<string, string>();
  for (const f of guide.fiches) {
    const o = f.origine?.trim();
    if (!o) continue;
    const key = fold(o);
    if (!seen.has(key)) seen.set(key, o);
  }
  return [...seen.values()];
}
