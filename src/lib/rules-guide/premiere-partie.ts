// Le périmètre partagé par le lien invité d'un guide — logique pure.
//
// Tout vient du guide importé, rien n'est propre à un jeu :
//   - le guide décrit une première partie officielle (guide.premierePartie,
//     ex. un scénario tutoriel) : Griotte en recommande TOUTES les étapes,
//     l'hôte décoche ce qu'il veut ;
//   - sinon, les chapitres du parcours de découverte (parcoursDecouverte)
//     servent d'étapes « apprendre » : rien n'est recommandé, l'hôte compose
//     lui-même son périmètre.
// Le choix enregistré n'est qu'une liste d'ids d'étapes : relu contre le
// guide à chaque affichage, il survit à un réimport (une étape disparue est
// oubliée).

import type {
  GuideReference,
  PremierePartieEtape,
  RulesGuide,
} from "@/lib/validation/rules-guide";
import { buildChapters, chapterTitle, type PathChapter } from "./path";

export type ShareScope = {
  /** « livret » : première partie officielle ; « decouverte » : à composer. */
  source: "livret" | "decouverte";
  titre: string;
  intro?: string;
  horsPerimetre: string[];
  refs: GuideReference[];
  etapes: PremierePartieEtape[];
};

/** Les étapes que l'hôte peut partager, ou null si le guide n'en a aucune. */
export function shareScope(guide: RulesGuide): ShareScope | null {
  const pp = guide.premierePartie;
  if (pp) return { source: "livret", ...pp };
  if (guide.parcoursDecouverte.length === 0) return null;
  return {
    source: "decouverte",
    titre: "Parcours de découverte",
    horsPerimetre: [],
    refs: [],
    // Mêmes ids que les chapitres du chemin de Griotte (c1, c2…).
    etapes: guide.parcoursDecouverte.map((s, i) => ({
      id: `c${i + 1}`,
      type: "apprendre" as const,
      titre: chapterTitle(s.titre),
      fiches: s.fiches,
      refs: [],
    })),
  };
}

/**
 * La recommandation de Griotte : toutes les étapes d'une première partie
 * officielle ; rien sans elle (l'hôte compose).
 */
export function recommendedEtapes(scope: ShareScope): string[] {
  return scope.source === "livret" ? scope.etapes.map((e) => e.id) : [];
}

/** Les étapes retenues, dans l'ordre du guide ; les ids inconnus sont ignorés. */
export function selectedEtapes(
  scope: Pick<ShareScope, "etapes">,
  ids: readonly string[],
): PremierePartieEtape[] {
  const keep = new Set(ids);
  return scope.etapes.filter((e) => keep.has(e.id));
}

/** Les étapes « apprendre » en chapitres de cartes et de questions (id = id de l'étape). */
export function premierePartieChapters(
  guide: RulesGuide,
  etapes: readonly PremierePartieEtape[],
): PathChapter[] {
  return buildChapters(
    guide,
    etapes
      .filter((e) => e.type === "apprendre")
      .map((e) => ({ id: e.id, titre: e.titre, fiches: e.fiches })),
  ).map((c) => ({ ...c, main: true, module: null }));
}

/**
 * Où reprendre la première partie : le premier chapitre pas encore fini.
 * `progress` = la progression locale du chemin, par id de chapitre.
 */
export function resumePoint(
  ids: readonly string[],
  progress: Readonly<Record<string, { done: boolean } | undefined>>,
): { verb: "Commencer" | "Reprendre" | "Revoir"; index: number; done: number } | null {
  if (ids.length === 0) return null;
  const done = ids.filter((id) => progress[id]?.done).length;
  const next = ids.findIndex((id) => !progress[id]?.done);
  if (next < 0) return { verb: "Revoir", index: 0, done };
  const started = ids.some((id) => progress[id]);
  return { verb: started ? "Reprendre" : "Commencer", index: next, done };
}
