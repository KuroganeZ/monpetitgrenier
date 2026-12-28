import { expect, it } from "vitest";
import { competitionRanks, podiumGroups } from "./ranking-presentation";

it("conserve l'égalité en troisième position, y compris au-delà des trois premières lignes", () => {
  const entries = [
    { name: "A", wins: 9, rate: 60 },
    { name: "B", wins: 7, rate: 50 },
    { name: "C", wins: 3, rate: 40 },
    { name: "D", wins: 3, rate: 40 },
    { name: "E", wins: 3, rate: 30 },
  ];
  const ranks = competitionRanks(entries, (a, b) => a.wins === b.wins && a.rate === b.rate);
  expect(ranks.map(r => r.rank)).toEqual([1, 2, 3, 3, 5]);
  expect(podiumGroups(ranks)?.find(g => g.rank === 3)?.entries.map(p => p.name)).toEqual(["C", "D"]);
  expect(entries.map(p => p.name)).toEqual(["A", "B", "C", "D", "E"]);
});
it("n'invente pas de deuxième rang si deux gagnants sont premiers", () => {
  const ranks = competitionRanks([7, 7, 5, 5], (a, b) => a === b);
  expect(ranks.map(r => r.rank)).toEqual([1, 1, 3, 3]);
  expect(podiumGroups(ranks)).toBeNull();
  expect(podiumGroups(competitionRanks([7, 6, 5, 5, 5], (a,b) => a === b))).toBeNull();
  expect(podiumGroups([])).toBeNull();
});
