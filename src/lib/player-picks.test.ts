import { describe, expect, it } from "vitest";
import { addName, distinctTables, remainingNames, tableLines } from "./player-picks";

const blank = () => ({ key: "new", name: "", score: 0 });

describe("remainingNames", () => {
  it("retire ceux qui jouent déjà, sans tenir compte de la casse", () => {
    expect(remainingNames(["Alice", "Bruno", "Chloé"], [" alice", ""])).toEqual(["Bruno", "Chloé"]);
  });
});

describe("addName", () => {
  it("remplit la première ligne vide", () => {
    const lines = [{ key: "a", name: "Alice", score: 0 }, { key: "b", name: " ", score: 3 }];
    expect(addName(lines, "Bruno", blank)).toEqual([
      { key: "a", name: "Alice", score: 0 },
      { key: "b", name: "Bruno", score: 3 },
    ]);
  });
  it("ajoute une ligne quand toutes sont prises", () => {
    expect(addName([{ key: "a", name: "Alice", score: 0 }], "Bruno", blank)).toHaveLength(2);
  });
  it("ne double pas un joueur déjà là", () => {
    const lines = [{ key: "a", name: "Alice", score: 0 }];
    expect(addName(lines, "ALICE", blank)).toBe(lines);
  });
});

describe("tableLines", () => {
  it("une ligne neuve par joueur de la tablée", () => {
    expect(tableLines(["Alice", "Bruno"], blank).map((l) => l.name)).toEqual(["Alice", "Bruno"]);
  });
});

describe("distinctTables", () => {
  const t = (label: string, names: string[]) => ({ label, names });
  it("écarte les doublons, les tablées solo et celle déjà en place", () => {
    expect(
      distinctTables(
        [
          t("Dernière partie", ["Alice", "Bruno"]),
          t("Soirée", ["bruno", "Alice"]),
          t("Solo", ["Chloé"]),
          t("Autre", ["Chloé", "Alice", "Bruno"]),
        ],
        ["Chloé", "Bruno", "Alice"],
      ),
    ).toEqual([t("Dernière partie", ["Alice", "Bruno"])]);
  });
});
