import { describe, expect, it } from "vitest";
import { shortTagName } from "./tag-label";

describe("shortTagName", () => {
  it.each([
    ["Placement d'ouvriers (worker placement)", "Placement d'ouvriers"],
    ["Gestion de main / hand management", "Gestion de main"],
    ["Social deduction (Loup-Garou, Avalon…)", "Social deduction"],
    ["Deckbuilding / deck construction", "Deckbuilding"],
    ["Roll & write / flip & write", "Roll & write"],
    ["Duel (2 joueurs uniquement)", "Duel"],
    ["Coopératif", "Coopératif"],
    ["  Party game  ", "Party game"],
  ])("%s → %s", (name, short) => expect(shortTagName(name)).toBe(short));

  it("ne coupe pas une barre oblique collée, ni un nom qui commence par une parenthèse", () => {
    expect(shortTagName("4X/stratégie")).toBe("4X/stratégie");
    expect(shortTagName("(Sans nom)")).toBe("(Sans nom)");
  });
});
