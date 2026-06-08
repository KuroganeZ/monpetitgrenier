// Tests unitaires pour slugify.
//
// Logique pure (string → string), idéale pour des cas limites :
// minuscules, accents, caractères spéciaux, tirets en bord, chaîne vide.

import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("met en minuscules", () => {
    expect(slugify("CATAN")).toBe("catan");
  });

  it("retire les accents", () => {
    expect(slugify("Café")).toBe("cafe");
    expect(slugify("Lès Aventuriers")).toBe("les-aventuriers");
  });

  it("remplace les caractères spéciaux par des tirets", () => {
    expect(slugify("Hello World!")).toBe("hello-world");
    expect(slugify("7 Wonders: Duel")).toBe("7-wonders-duel");
  });

  it("garde les chiffres", () => {
    expect(slugify("Pandemic 2")).toBe("pandemic-2");
  });

  it("fusionne les séparateurs consécutifs en un seul tiret", () => {
    expect(slugify("a   b")).toBe("a-b");
    expect(slugify("a -- b")).toBe("a-b");
  });

  it("supprime les tirets de début et de fin", () => {
    expect(slugify("!hello!")).toBe("hello");
    expect(slugify("  spaced  ")).toBe("spaced");
  });

  it("retourne une chaîne vide quand il ne reste rien d'utile", () => {
    expect(slugify("")).toBe("");
    expect(slugify("!!!")).toBe("");
  });

  it("gère un vrai nom de jeu accentué et ponctué", () => {
    expect(slugify("Les Aventuriers du Rail : Europe")).toBe(
      "les-aventuriers-du-rail-europe",
    );
  });
});
