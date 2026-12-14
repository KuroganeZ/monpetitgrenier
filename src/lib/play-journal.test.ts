import { describe, expect, it } from "vitest";
import { journalStats, journalKey, dayOfMonth, groupPlaysByMonth } from "./play-journal";

describe("groupPlaysByMonth", () => {
  it("range les parties par mois, au fuseau de Paris", () => {
    const plays = [
      { id: "a", playedAt: new Date("2026-11-03T20:00:00Z") },
      { id: "b", playedAt: new Date("2026-10-31T23:30:00Z") }, // 1er nov. à Paris
      { id: "c", playedAt: new Date("2026-10-12T19:00:00Z") },
    ];
    const months = groupPlaysByMonth(plays);
    expect(months.map((m) => [m.label, m.plays.map((p) => p.id)])).toEqual([
      ["Novembre 2026", ["a", "b"]],
      ["Octobre 2026", ["c"]],
    ]);
  });

  it("ne crée rien sans partie", () => {
    expect(groupPlaysByMonth([])).toEqual([]);
  });
});

describe("dayOfMonth", () => {
  it("donne le jour au fuseau de Paris", () => {
    expect(dayOfMonth(new Date("2026-10-31T23:30:00Z"))).toBe("1");
  });
});

it("regroupe les titres hors collection sans confondre les éditions", () => {
  expect(journalKey("  L’ÉTÉ   2 ")).toBe(journalKey("l'été 2"));
  expect(journalKey("Azul 2")).not.toBe(journalKey("Azul"));
});

it("distingue la fréquence, les jeux et les journées à Paris", () => {
  expect(journalStats([
    { gameId: "a", outside: true, playedAt: new Date("2026-10-31T23:30Z") },
    { gameId: "a", outside: true, playedAt: new Date("2026-11-01T10:00Z") },
    { gameId: "b", outside: false, playedAt: new Date("2026-10-31T18:00Z") },
  ])).toEqual({ games: 2, days: 2, outside: 2, total: 3 });
});
