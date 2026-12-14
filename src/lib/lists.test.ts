import { describe, expect, it } from "vitest";
import { gameHref, listHref, parseListParam } from "./lists";

describe("parseListParam", () => {
  it("reconnaît les onglets connus", () => {
    expect(parseListParam("prets")).toBe("prets");
    expect(parseListParam("partis")).toBe("partis");
    expect(parseListParam("extensions")).toBe("extensions");
  });

  it("ouvre les prêts par défaut", () => {
    expect(parseListParam(undefined)).toBe("prets");
    expect(parseListParam("inconnu")).toBe("prets");
    expect(parseListParam(["extensions", "envies"])).toBe("prets");
  });
});

describe("listHref", () => {
  it("garde l'adresse courte pour l'onglet par défaut", () => {
    expect(listHref("prets")).toBe("/listes");
    expect(listHref("partis")).toBe("/listes?liste=partis");
    expect(listHref("extensions")).toBe("/listes?liste=extensions");
  });
});

describe("gameHref", () => {
  it("mène à la fiche du jeu", () => {
    expect(gameHref({ id: "b" })).toBe("/library/b");
  });
});

it("conserve l’onglet des envies et des acquisitions dans le lien", () => {
  for (const key of ["envies", "achats"] as const) {
    expect(parseListParam(key)).toBe(key);
    expect(listHref(key)).toBe("/listes?liste=" + key);
  }
});
