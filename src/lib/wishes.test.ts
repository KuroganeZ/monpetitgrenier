import { describe, expect, it } from "vitest";
import { formatPriceInput, parsePriceInput, sortWishes } from "./wishes";
import type { WishPriority } from "@prisma/client";

function wish(
  name: string,
  priority: WishPriority | null,
  createdAt: string,
  hasNote = true,
) {
  return {
    name,
    createdAt: new Date(createdAt),
    personalNote: hasNote ? { wishPriority: priority } : null,
  };
}

describe("sortWishes", () => {
  it("range par priorité, les envies sans priorité à la fin", () => {
    const sorted = sortWishes([
      wish("Sans", null, "2026-10-05"),
      wish("Un jour", "LOW", "2026-10-04"),
      wish("Très envie", "HIGH", "2026-10-01"),
      wish("Envie", "MEDIUM", "2026-10-03"),
      wish("Sans note", null, "2026-10-02", false),
    ]);
    expect(sorted.map((w) => w.name)).toEqual([
      "Très envie",
      "Envie",
      "Un jour",
      "Sans",
      "Sans note",
    ]);
  });

  it("à priorité égale, la plus récente d'abord, puis par nom", () => {
    const sorted = sortWishes([
      wish("Ancienne", "HIGH", "2026-09-01"),
      wish("Zénith", "HIGH", "2026-10-01"),
      wish("Azul", "HIGH", "2026-10-01"),
    ]);
    expect(sorted.map((w) => w.name)).toEqual(["Azul", "Zénith", "Ancienne"]);
  });

  it("ne modifie pas la liste reçue", () => {
    const wishes = [wish("B", "LOW", "2026-10-01"), wish("A", "HIGH", "2026-10-01")];
    sortWishes(wishes);
    expect(wishes.map((w) => w.name)).toEqual(["B", "A"]);
  });
});

describe("parsePriceInput", () => {
  it("lit la virgule comme le point", () => {
    expect(parsePriceInput("54,90")).toBe(5490);
    expect(parsePriceInput("54.9")).toBe(5490);
    expect(parsePriceInput("40")).toBe(4000);
  });

  it("ignore les espaces et le symbole €", () => {
    expect(parsePriceInput(" 54,90 € ")).toBe(5490);
    expect(parsePriceInput("1 054,90 €")).toBe(105490);
  });

  it("évite les erreurs d'arrondi du binaire", () => {
    expect(parsePriceInput("19,99")).toBe(1999);
    expect(parsePriceInput("0,29")).toBe(29);
  });

  it("renvoie null quand rien n'est saisi", () => {
    expect(parsePriceInput("")).toBeNull();
    expect(parsePriceInput("   ")).toBeNull();
  });

  it("renvoie NaN sur une saisie illisible", () => {
    expect(parsePriceInput("abc")).toBeNaN();
    expect(parsePriceInput("-5")).toBeNaN();
    expect(parsePriceInput("54,999")).toBeNaN();
    expect(parsePriceInput("54,9,0")).toBeNaN();
  });
});

describe("formatPriceInput", () => {
  it("prépare le champ à partir des centimes", () => {
    expect(formatPriceInput(5490)).toBe("54,90");
    expect(formatPriceInput(4000)).toBe("40");
    expect(formatPriceInput(5)).toBe("0,05");
    expect(formatPriceInput(null)).toBe("");
  });

  it("se relit à l'identique", () => {
    for (const cents of [0, 5, 1999, 4000, 5490, 99999]) {
      expect(parsePriceInput(formatPriceInput(cents))).toBe(cents);
    }
  });
});
