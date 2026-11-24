// Le chemin de Griotte : chapitres, cartes, questions.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";
import { blocksToCards, chapterTitle, guideQuestions, learningPath, splitLead } from "./path";

const guide: RulesGuide = rulesGuideSchema.parse(example);
const fiche = { id: "f", titre: "F", position: 1, count: 1 };

describe("chapterTitle", () => {
  it("retire la numérotation du parcours", () => {
    expect(chapterTitle("1. Comprendre la course")).toBe("Comprendre la course");
    expect(chapterTitle("12) Le tour")).toBe("Le tour");
    expect(chapterTitle("Monde Souterrain : Duché")).toBe("Monde Souterrain : Duché");
  });
});

describe("splitLead", () => {
  it("met la première phrase en avant quand elle est assez longue", () => {
    expect(
      splitLead("Le premier joueur à 30 points gagne la partie aussitôt. Pas de dernier tour."),
    ).toEqual({
      lead: "Le premier joueur à 30 points gagne la partie aussitôt.",
      rest: "Pas de dernier tour.",
    });
  });

  it("garde entière une phrase courte ou unique", () => {
    expect(splitLead("Prenez 2 pommes. Puis jouez.")).toEqual({
      lead: "Prenez 2 pommes. Puis jouez.",
      rest: null,
    });
    expect(splitLead("Une seule phrase ici")).toEqual({ lead: "Une seule phrase ici", rest: null });
  });
});

describe("blocksToCards", () => {
  it("une carte par paragraphe, liste, avertissement ; une par étape", () => {
    const cards = blocksToCards(
      [
        { t: "p", x: "Un." },
        { t: "ul", x: ["a", "b"] },
        { t: "ol", x: ["Premier", "Deuxième", "Troisième"] },
        { t: "warn", x: "Attention." },
      ],
      fiche,
    );
    expect(cards.map((c) => c.kind)).toEqual(["texte", "liste", "etape", "etape", "etape", "attention"]);
    expect(cards[3]).toMatchObject({ index: 2, total: 3, text: "Deuxième", previous: "Premier", label: null });
    expect(cards[2]).toMatchObject({ previous: null });
  });

  it("garde le nom des étapes nommées", () => {
    const [a, b] = blocksToCards(
      [{ t: "steps", x: [{ k: "Aurore", x: "Préparer." }, { k: "Jour", x: "Agir." }] }],
      fiche,
    );
    expect(a).toMatchObject({ label: "Aurore", text: "Préparer.", previous: null });
    expect(b).toMatchObject({ label: "Jour", previous: "Aurore : Préparer." });
  });
});

describe("learningPath", () => {
  it("un chapitre par section du parcours, cartes tirées de l'essentiel", () => {
    const path = learningPath(guide);
    expect(path.map((c) => [c.id, c.titre, c.main])).toEqual([
      ["c1", "Le but", true],
      ["c2", "Jouer", true],
    ]);
    // but-du-jeu : 1 paragraphe. recolter : paragraphe + avertissement ;
    // fin-de-partie : liste numérotée de 2 étapes.
    expect(path[0].cards).toHaveLength(1);
    expect(path[1].cards.map((c) => c.kind)).toEqual(["texte", "attention", "etape", "etape"]);
    expect(path[1].fiches).toEqual([
      { id: "recolter", titre: "Récolter", cards: 2 },
      { id: "fin-de-partie", titre: "Fin de partie", cards: 2 },
    ]);
    expect(path[1].cards[2].fiche).toEqual({ id: "fin-de-partie", titre: "Fin de partie", position: 2, count: 2 });
  });

  it("rattache chaque question au premier chapitre qui cite sa fiche", () => {
    const path = learningPath(guide);
    expect(path[0].questions).toEqual([]);
    expect(path[1].questions.map((q) => q.reponse)).toEqual(["La partie se termine."]);
    expect(path[1].minutes).toBeGreaterThanOrEqual(1);
  });

  it("ne pose pas deux fois la même question", () => {
    const g = structuredClone(guide) as RulesGuide & { questionsComprehension: unknown[] };
    g.questionsComprehension = [{ question: "Q ?", reponse: "R.", fiches: ["but-du-jeu", "recolter"] }];
    const path = learningPath(g);
    expect(path[0].questions).toHaveLength(1);
    expect(path[1].questions).toHaveLength(0);
  });

  it("place les chapitres d'extension à part", () => {
    const g = structuredClone(guide);
    g.modules = [...g.modules, { id: "ext", titre: "Extension" }];
    g.parcoursDecouverte[1].module = "ext";
    const path = learningPath(g);
    expect(path[1]).toMatchObject({ main: false, module: "Extension" });
  });
});

describe("guideQuestions", () => {
  it("ignore une question mal formée sans perdre les autres", () => {
    const g = structuredClone(guide) as RulesGuide & { questionsComprehension: unknown[] };
    g.questionsComprehension = [
      { question: "Sans réponse ?" },
      "n'importe quoi",
      { question: "Q ?", reponse: "R.", fiches: ["recolter", "fiche-disparue"] },
    ];
    expect(guideQuestions(g)).toEqual([
      expect.objectContaining({ question: "Q ?", fiches: ["recolter"] }),
    ]);
  });

  it("rend une liste vide sans questionsComprehension", () => {
    const g = structuredClone(guide) as Record<string, unknown>;
    delete g.questionsComprehension;
    expect(guideQuestions(g as RulesGuide)).toEqual([]);
  });
});
