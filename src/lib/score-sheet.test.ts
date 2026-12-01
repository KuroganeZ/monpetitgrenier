// La feuille de score guidée : ce qu'une case accepte, et les totaux.

import { describe, expect, it } from "vitest";
import { cleanCell, sheetTotal, sheetTotals } from "./score-sheet";

describe("feuille de score", () => {
  it("ne garde d'une case qu'un entier, signe moins compris", () => {
    expect(cleanCell("12")).toBe("12");
    expect(cleanCell("1 2 pts")).toBe("12");
    expect(cleanCell("-3")).toBe("-3");
    expect(cleanCell("-")).toBe("-");
    expect(cleanCell("abc")).toBe("");
  });

  it("additionne les cases remplies ; vide ou « - » vaut 0", () => {
    const ids = ["navires", "contrats", "pieces"];
    expect(sheetTotal({ navires: "9", contrats: "", pieces: "4" }, ids)).toBe(13);
    expect(sheetTotal({ navires: "-", pieces: "-2" }, ids)).toBe(-2);
    expect(sheetTotal(undefined, ids)).toBe(0);
    // Une case d'une catégorie qui n'est plus au décompte ne compte pas.
    expect(sheetTotal({ ancienne: "50", navires: "3" }, ids)).toBe(3);
  });

  it("donne le total de chaque joueur", () => {
    expect(
      sheetTotals({ a: { navires: "6", pieces: "2" }, b: { contrats: "5" } }, ["a", "b", "c"], [
        "navires",
        "contrats",
        "pieces",
      ]),
    ).toEqual({ a: 8, b: 5, c: 0 });
  });
});
