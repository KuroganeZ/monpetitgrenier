import { describe, expect, it } from "vitest";
import { aidToTemplate, templateFileName } from "./player-aid-template";
import { playerAidSchema } from "./validation/player-aid";

describe("aidToTemplate", () => {
  it("donne un modèle complet, valide à l'import, pour un jeu sans aide", () => {
    const template = aidToTemplate(null);
    expect(template.turnOrder).toEqual([
      { title: "", summary: "", detail: "" },
    ]);
    expect(template.actions[0].category).toBe("principale");
    expect(template.explain).toEqual({
      win: "",
      turn: "",
      end: "",
      pitfalls: "",
    });
    expect(playerAidSchema.safeParse(template).success).toBe(true);
  });

  it("garde le contenu existant et n'ajoute des lignes vides qu'aux listes vides", () => {
    const aid = playerAidSchema.parse({
      objective: "Gagner",
      turnOrder: [{ title: "Piocher", summary: "Une carte" }],
      pages: { "fiche-tour": 6 },
    });
    const template = aidToTemplate(aid);
    expect(template.objective).toBe("Gagner");
    expect(template.turnOrder).toEqual([
      { title: "Piocher", summary: "Une carte", detail: "" },
    ]);
    expect(template.faq).toEqual([{ q: "", a: "" }]);
    expect(template.pages).toEqual({ "fiche-tour": 6 });
  });
});

describe("templateFileName", () => {
  it("donne un nom de fichier sans accents ni espaces", () => {
    expect(templateFileName("Les Aventuriers du Rail : Europe")).toBe(
      "aide-les-aventuriers-du-rail-europe.json",
    );
    expect(templateFileName("¿?")).toBe("aide-jeu.json");
  });
});
