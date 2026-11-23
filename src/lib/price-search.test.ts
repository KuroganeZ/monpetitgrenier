import { describe, expect, it } from "vitest";
import { PRICE_SHOPS, bggGameUrl } from "./price-search";

const shop = (id: string) => PRICE_SHOPS.find((s) => s.id === id)!;

describe("PRICE_SHOPS", () => {
  it("remplit la recherche de chaque boutique avec le nom du jeu", () => {
    expect(shop("philibert").url("Root")).toBe(
      "https://www.philibertnet.com/fr/recherche?search_query=Root",
    );
    expect(shop("okkazeo").url("Root")).toBe(
      "https://www.okkazeo.com/jeux/resultats?rech_nom=Root",
    );
  });

  it("précise « jeu de société » sur les sites généralistes", () => {
    expect(shop("idealo").url("Root")).toBe(
      "https://www.idealo.fr/prechcat.html?q=Root%20jeu%20de%20soci%C3%A9t%C3%A9",
    );
    expect(shop("amazon").url("Root")).toContain("k=Root%20jeu%20de%20soci");
  });

  it("encode les noms qui contiennent des caractères spéciaux", () => {
    expect(shop("ludum").url("Cash 'n Guns & Co")).toBe(
      "https://www.ludum.fr/rechercher?controller=search&s=Cash%20'n%20Guns%20%26%20Co",
    );
  });

  it("n'ouvre que des adresses https", () => {
    for (const s of PRICE_SHOPS) expect(s.url("x")).toMatch(/^https:\/\//);
  });
});

describe("bggGameUrl", () => {
  it("pointe vers la fiche du jeu", () => {
    expect(bggGameUrl(237182)).toBe("https://boardgamegeek.com/boardgame/237182");
  });
});
