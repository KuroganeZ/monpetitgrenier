// « Comparer » deux rôles d'un guide — logique pure.
//
// Deux familles de rôles se comparent :
//   - les factions (catégories `faction: true`) : chacune est un camp
//     autonome, et sa PREMIÈRE fiche le présente ; c'est elle qu'on compare ;
//   - une famille de profils (`profils: true`) : ses profils, sans la
//     synthèse ni les règles communes (cf. profils.ts).
// On compare l'essentiel des deux, côte à côte.

import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { splitProfiles } from "./profils";

/** La famille comparée : toutes les factions, ou une catégorie de profils. */
export const FACTIONS_GROUP = "factions";

export type CompareCandidate = { id: string; label: string; fiche: GuideFiche };

export function compareCandidates(guide: RulesGuide, groupe: string): CompareCandidate[] {
  if (groupe === FACTIONS_GROUP) {
    return guide.categories
      .filter((c) => c.faction)
      .flatMap((c) => {
        const fiche = guide.fiches.find((f) => f.cat === c.id);
        return fiche ? [{ id: fiche.id, label: c.titre, fiche }] : [];
      });
  }
  const category = guide.categories.find((c) => c.id === groupe && c.profils);
  if (!category) return [];
  const { profiles } = splitProfiles(guide.fiches.filter((f) => f.cat === category.id));
  return profiles.map((f) => ({ id: f.id, label: f.titre, fiche: f }));
}

/** Les familles comparables du guide (il en faut au moins deux rôles). */
export function compareGroups(guide: RulesGuide): { id: string; titre: string }[] {
  const groups: { id: string; titre: string }[] = [];
  if (compareCandidates(guide, FACTIONS_GROUP).length >= 2) {
    groups.push({ id: FACTIONS_GROUP, titre: "Les factions" });
  }
  for (const c of guide.categories) {
    if (c.profils && compareCandidates(guide, c.id).length >= 2) {
      groups.push({ id: c.id, titre: c.titre });
    }
  }
  return groups;
}

/**
 * Les deux rôles à montrer : ceux demandés s'ils existent et diffèrent,
 * sinon les premiers de la famille — la vue est utile dès l'ouverture.
 */
export function pickPair(
  candidates: CompareCandidate[],
  a: string,
  b: string,
): [CompareCandidate, CompareCandidate] | null {
  if (candidates.length < 2) return null;
  const find = (id: string) => candidates.find((c) => c.id === id);
  const first = find(a) ?? candidates[0];
  const second =
    find(b) && b !== first.id ? find(b)! : (candidates.find((c) => c.id !== first.id) as CompareCandidate);
  return [first, second];
}
