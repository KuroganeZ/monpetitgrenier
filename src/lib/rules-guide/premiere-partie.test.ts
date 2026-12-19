// La première partie d'un guide (premierePartie) : contrat d'import, choix
// de l'hôte, chapitres de l'invité.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import voidfall from "../../../docs/pilotes/voidfall-premiere-partie.json";
import { guestEtapesSchema } from "@/lib/validation/guide-share";
import {
  premierePartieSchema,
  rulesGuideSchema,
  type RulesGuide,
} from "@/lib/validation/rules-guide";
import {
  premierePartieChapters,
  recommendedEtapes,
  resumePoint,
  selectedEtapes,
  shareScope,
} from "./premiere-partie";

const premierePartie = {
  titre: "Partie d'initiation",
  intro: "Le livret conseille de commencer par [[but-du-jeu]].",
  refs: [{ doc: "livret", section: "Première partie", pages: [2] }],
  etapes: [
    { id: "apprendre-but", type: "apprendre", titre: "Le but", fiches: ["but-du-jeu"] },
    { id: "jouer", type: "table", titre: "Jouer une manche", consigne: "Récoltez." },
    { id: "apprendre-fin", type: "apprendre", titre: "La fin", fiches: ["fin-de-partie"] },
  ],
};

function withPremierePartie(pp: unknown) {
  return rulesGuideSchema.safeParse({ ...example, premierePartie: pp });
}

describe("premierePartie (import)", () => {
  it("reste facultatif : un guide sans première partie est valide", () => {
    expect(rulesGuideSchema.safeParse(example).success).toBe(true);
  });

  it("accepte une première partie cohérente", () => {
    expect(withPremierePartie(premierePartie).success).toBe(true);
  });

  it("refuse fiches, sources et liens inconnus, ids en double, étape « apprendre » sans fiche", () => {
    const r = withPremierePartie({
      ...premierePartie,
      intro: "Voir [[nulle-part]].",
      refs: [{ doc: "inconnu", section: "x" }],
      etapes: [
        { id: "a", type: "apprendre", titre: "A", fiches: ["absente"] },
        { id: "a", type: "apprendre", titre: "B" },
      ],
    });
    expect(r.success).toBe(false);
    const messages = r.error!.issues.map((i) => i.message).join("\n");
    expect(messages).toContain("fiche liée introuvable « nulle-part »");
    expect(messages).toContain("source introuvable « inconnu »");
    expect(messages).toContain("fiche introuvable « absente »");
    expect(messages).toContain("Étape de première partie en double : « a »");
    expect(messages).toContain("une étape « apprendre » a besoin d'au moins une fiche");
  });

  it("exige au moins une référence et une étape", () => {
    expect(premierePartieSchema.safeParse({ ...premierePartie, refs: [] }).success).toBe(false);
    expect(premierePartieSchema.safeParse({ ...premierePartie, etapes: [] }).success).toBe(false);
  });

  it("le pilote Voidfall respecte le contrat", () => {
    const pp = premierePartieSchema.parse(voidfall);
    expect(pp.etapes.map((e) => e.id)).toEqual([
      "mise-en-place",
      "regles-cycle-1",
      "regles-cycle-1-focus",
      "regles-cycle-1-evaluation",
      "regles-cycle-1-ressources-secteurs",
      "regles-cycle-1-flottes",
      "regles-cycle-1-pages-27-30",
      "jouer-cycle-1",
      "regles-cycles-2-3",
      "jouer-cycle-2",
      "jouer-cycle-3",
    ]);
    for (const e of pp.etapes) expect(e.refs.length).toBeGreaterThan(0);
  });
});

describe("choix de l'hôte", () => {
  const guide: RulesGuide = rulesGuideSchema.parse({ ...example, premierePartie });
  const pp = shareScope(guide)!;

  it("Griotte recommande toutes les étapes, dans l'ordre du livret", () => {
    expect(recommendedEtapes(pp)).toEqual(["apprendre-but", "jouer", "apprendre-fin"]);
  });

  it("garde l'ordre du livret et oublie les étapes disparues", () => {
    expect(selectedEtapes(pp, ["apprendre-fin", "disparue", "apprendre-but"]).map((e) => e.id)).toEqual([
      "apprendre-but",
      "apprendre-fin",
    ]);
  });

  it("refuse un choix vide", () => {
    expect(guestEtapesSchema.safeParse([]).success).toBe(false);
    expect(guestEtapesSchema.safeParse(["jouer"]).success).toBe(true);
  });

  it("seules les étapes « apprendre » deviennent des chapitres, questions comprises", () => {
    const chapters = premierePartieChapters(guide, selectedEtapes(pp, recommendedEtapes(pp)));
    expect(chapters.map((c) => [c.id, c.number, c.main])).toEqual([
      ["apprendre-but", 1, true],
      ["apprendre-fin", 2, true],
    ]);
    expect(chapters[0].cards.length).toBeGreaterThan(0);
    expect(chapters[1].questions.map((q) => q.fiches)).toEqual([["fin-de-partie"]]);
  });
});

describe("guide sans première partie (pas de scénario officiel ou données absentes)", () => {
  const guide: RulesGuide = rulesGuideSchema.parse(example);

  it("propose les chapitres du parcours de découverte, sans rien recommander", () => {
    const scope = shareScope(guide)!;
    expect(scope.source).toBe("decouverte");
    expect(scope.etapes.map((e) => [e.id, e.type])).toEqual(
      guide.parcoursDecouverte.map((_, i) => [`c${i + 1}`, "apprendre"]),
    );
    expect(recommendedEtapes(scope)).toEqual([]);
  });

  it("l'hôte compose son périmètre : ses chapitres deviennent ceux de l'invité", () => {
    const scope = shareScope(guide)!;
    const chosen = selectedEtapes(scope, ["c1"]);
    const chapters = premierePartieChapters(guide, chosen);
    expect(chapters.map((c) => c.id)).toEqual(["c1"]);
    expect(chapters[0].fiches.map((f) => f.id)).toEqual(guide.parcoursDecouverte[0].fiches);
  });

  it("rien à partager sans parcours de découverte", () => {
    expect(shareScope({ ...guide, parcoursDecouverte: [] })).toBeNull();
  });
});

describe("reprise de l'invité", () => {
  const ids = ["a", "b", "c"];

  it("commence au premier chapitre sans progression", () => {
    expect(resumePoint(ids, {})).toEqual({ verb: "Commencer", index: 0, done: 0 });
  });

  it("reprend au premier chapitre pas fini, même commencé plus loin", () => {
    expect(resumePoint(ids, { a: { done: true }, c: { done: false } })).toEqual({
      verb: "Reprendre",
      index: 1,
      done: 1,
    });
  });

  it("propose de revoir quand tout est appris, et rien sans chapitre", () => {
    const all = { a: { done: true }, b: { done: true }, c: { done: true } };
    expect(resumePoint(ids, all)).toEqual({ verb: "Revoir", index: 0, done: 3 });
    expect(resumePoint([], {})).toBeNull();
  });
});