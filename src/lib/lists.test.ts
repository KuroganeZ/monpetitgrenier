import { describe, expect, it } from "vitest";
import { gameHref, listHref, parseListParam } from "./lists";

describe("parseListParam", () => {
  it("reconnaît les onglets connus", () => {
    expect(parseListParam("envies")).toBe("envies");
    expect(parseListParam("prets")).toBe("prets");
    expect(parseListParam("extensions")).toBe("extensions");
  });

  it("ouvre les envies par défaut", () => {
    expect(parseListParam(undefined)).toBe("envies");
    expect(parseListParam("possedes")).toBe("envies");
    expect(parseListParam(["extensions", "envies"])).toBe("envies");
  });
});

describe("listHref", () => {
  it("garde l'adresse courte pour l'onglet par défaut", () => {
    expect(listHref("envies")).toBe("/listes");
    expect(listHref("prets")).toBe("/listes?liste=prets");
    expect(listHref("extensions")).toBe("/listes?liste=extensions");
  });
});

describe("gameHref", () => {
  it("mène à la fiche canonique selon le statut", () => {
    expect(gameHref({ id: "a", wishlist: true })).toBe("/wishlist/a");
    expect(gameHref({ id: "b", wishlist: false })).toBe("/library/b");
  });
});
