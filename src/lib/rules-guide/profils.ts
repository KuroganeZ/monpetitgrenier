// Catégories de profils et points à vérifier partagés — logique pure.
//
// Une catégorie de profils (`"profils": true`) se lit ainsi :
//   - sa première fiche est la synthèse, épinglée en tête ;
//   - les fiches qui ont une `origine` sont les profils : ce sont elles
//     que comptent l'en-tête, le filtre et les pastilles d'origine ;
//   - les autres (sans origine) sont des règles communes, listées à part
//     sous la synthèse, sans compter.

import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { fold } from "./search";

export type ProfileSplit = {
  pinned: GuideFiche | null;
  /** Fiches sans origine (hors synthèse) : règles communes. */
  others: GuideFiche[];
  /** Les profils, dans l'ordre du fichier. */
  profiles: GuideFiche[];
};

export function splitProfiles(fiches: GuideFiche[]): ProfileSplit {
  const pinned = fiches.length > 1 ? fiches[0]! : null;
  const rest = pinned ? fiches.slice(1) : fiches;
  return {
    pinned,
    others: rest.filter((f) => !f.origine?.trim()),
    profiles: rest.filter((f) => f.origine?.trim()),
  };
}

/** Le nombre de profils d'une catégorie, ou null si ce n'en est pas une. */
export function profileCount(guide: RulesGuide, catId: string): number | null {
  const cat = guide.categories.find((c) => c.id === catId);
  if (!cat?.profils) return null;
  return splitProfiles(guide.fiches.filter((f) => f.cat === catId)).profiles.length;
}

export type OriginGroup = { origine: string; count: number };

/**
 * Les origines des profils, dans l'ordre du premier apparu, avec leur
 * nombre. Casse et accents ignorés pour regrouper ; on garde le premier
 * texte rencontré.
 */
export function originGroups(items: { origine: string | null }[]): OriginGroup[] {
  const groups = new Map<string, OriginGroup>();
  for (const item of items) {
    const o = item.origine?.trim();
    if (!o) continue;
    const key = fold(o);
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { origine: o, count: 1 });
  }
  return [...groups.values()];
}

/** Au-delà, un point à vérifier est « partagé ». */
export const WIDE_POINT_FROM = 5;

/** Les fiches liées à un point : celles qu'il cite et celles qui le citent. */
export function pointFiches(guide: RulesGuide, pointId: string): Set<string> {
  const point = guide.pointsAVerifier.find((p) => p.id === pointId);
  const ids = new Set(point?.fiches ?? []);
  for (const f of guide.fiches) if (f.pv.includes(pointId)) ids.add(f.id);
  return ids;
}

/**
 * Un point lié à plus de 4 fiches ne se répète pas dans chacune : il
 * s'affiche une fois en tête de chaque catégorie concernée.
 */
export function isWidePoint(guide: RulesGuide, pointId: string): boolean {
  return pointFiches(guide, pointId).size >= WIDE_POINT_FROM;
}

/** Les points à afficher dans une fiche (les partagés en sont exclus). */
export function fichePoints(guide: RulesGuide, fiche: GuideFiche) {
  return guide.pointsAVerifier.filter(
    (p) =>
      (fiche.pv.includes(p.id) || p.fiches.includes(fiche.id)) && !isWidePoint(guide, p.id),
  );
}

/** Les points partagés qui touchent au moins une fiche de la catégorie. */
export function categoryPoints(guide: RulesGuide, catId: string) {
  const inCat = new Set(guide.fiches.filter((f) => f.cat === catId).map((f) => f.id));
  return guide.pointsAVerifier.filter((p) => {
    const ids = pointFiches(guide, p.id);
    return ids.size >= WIDE_POINT_FROM && [...ids].some((id) => inCat.has(id));
  });
}
