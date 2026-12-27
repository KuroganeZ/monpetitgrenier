import { describe, expect, it } from "vitest";
import { scoreRanking } from "./score-ranking";

const entries = [
  { playerId: "a", name: "Alex", score: 19 },
  { playerId: "b", name: "Noa", score: 19 },
  { playerId: "c", name: "Lou", score: -3 },
  { playerId: "d", name: "   ", score: 900 },
  { playerId: "e", name: "Sacha", score: null },
  { playerId: "f", name: "Cam", score: NaN },
];

describe("scoreRanking (affichage uniquement)", () => {
  it("partage les rangs ex æquo et garde l'ordre de saisie intact", () => {
    expect(scoreRanking(entries, "HIGHEST").map(e => [e.playerId, e.rank])).toEqual([["a", 1], ["b", 1], ["c", 3]]);
    expect(entries.map(e => e.playerId)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  it("classe au plus bas y compris les scores négatifs", () => {
    expect(scoreRanking(entries, "LOWEST").map(e => [e.playerId, e.rank])).toEqual([["c", 1], ["a", 2], ["b", 2]]);
  });
  it("ne classe pas une partie coopérative ni des fiches non renseignées", () => {
    expect(scoreRanking(entries, "COOP")).toEqual([]);
    expect(scoreRanking(entries.slice(3), "HIGHEST")).toEqual([]);
  });
});
