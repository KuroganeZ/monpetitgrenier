// Extraits du guide joints au bot : seules les fiches utiles à la question.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";
import { guideExcerpt, guideOverview, questionTokens } from "./bot-excerpt";

const guide: RulesGuide = rulesGuideSchema.parse(example);

describe("questionTokens", () => {
  it("garde les mots utiles, repliés, sans mots courants ni doublons", () => {
    expect(questionTokens("Combien de pommes peut-on récolter ? Récolter !")).toEqual([
      "pommes",
      "peut-on",
      "recolter",
    ]);
  });
});

describe("guideExcerpt", () => {
  it("joint la fiche qui répond, pas les autres", () => {
    const text = guideExcerpt(guide, "Combien de pommes en main au maximum ?")!;
    expect(text).toContain("### Récolter");
    expect(text).toContain("Jamais plus de 5 pommes en main.");
    expect(text).toContain("Détail :");
    expect(text).not.toContain("### But du jeu");
  });

  it("met la fiche dont le titre correspond en premier", () => {
    const text = guideExcerpt(guide, "Comment se passe la fin de partie et les pommes ?")!;
    expect(text.indexOf("### Fin de partie")).toBe(0);
  });

  it("suit un terme du lexique vers ses fiches", () => {
    expect(guideExcerpt(guide, "C'est quoi le verger ?")).toContain("### Récolter");
  });

  it("s'aide de la question précédente pour une relance courte", () => {
    expect(guideExcerpt(guide, "Et l'égalité ?")).toContain("### Fin de partie");
    expect(guideExcerpt(guide, "Et sinon ?", "Comment récolter ?")).toContain("### Récolter");
  });

  it("rend null si rien ne correspond", () => {
    expect(guideExcerpt(guide, "Et sinon ?")).toBeNull();
    expect(guideExcerpt(guide, "Quelle heure est-il à Tokyo ?")).toBeNull();
  });

  it("remplace les liens [[id]] par leur libellé", () => {
    expect(guideExcerpt(guide, "Comment gagner des étoiles ?")).toContain(
      "Voir la récolte.",
    );
  });
});

describe("guideOverview", () => {
  it("résume le jeu et liste les fiches, sans syntaxe en ligne", () => {
    const text = guideOverview(guide);
    expect(text).toContain("Fiches du guide : But du jeu ; Récolter ; Fin de partie");
    expect(text).toContain("Déroulement :\n1. Récolter, puis échanger.");
    expect(text).not.toContain("**");
    expect(text).not.toContain("[[");
  });
});
