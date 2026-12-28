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

import { filterJournal, journalPage, journalResult, journalScope, type JournalPlay } from "./play-journal";

function item(id: string, patch: Partial<JournalPlay> = {}): JournalPlay {
  return {
    id, playedAt: new Date("2026-12-27T18:00Z"), gameId: "box", gameName: "Éclipse",
    outside: false, attached: false, imageUrl: null, thumbnailUrl: null,
    night: null, context: "MAISON", durationSeconds: null, roundCount: null,
    playersCount: null, memory: null, scores: [], ...patch,
  };
}

it("recherche titres, noms et soirées sans accent AVANT pagination", () => {
  const games = [
    item("a", { scores: [{ score: 2, won: true, player: { name: "Éloïse" } }] }),
    item("b", { night: { id: "n", title: "L'Été" } }),
    item("c", { gameId: "other", outside: true, gameName: "Root", memory: "Éclipse" }),
  ];
  expect(filterJournal(games, "", "", "eclipse Eloise").map(p => p.id)).toEqual(["a"]);
  expect(filterJournal(games, "soirees", "", "ete").map(p => p.id)).toEqual(["b"]);
  expect(filterJournal(games, "notes", "", "eclipse")).toEqual([]);
  expect(filterJournal(games, "hors", "box", "").length).toBe(2); // ancien deep link jeu prioritaire
  expect(filterJournal(games, "hors", "", "root").map(p => p.id)).toEqual(["c"]);
  expect(journalScope("inconnu")).toBe("");
});

it("retrouve le feuillet d'une partie commune en ignorant le numéro erroné", () => {
  const items = Array.from({ length: 65 }, (_, i) => item(String(i)));
  expect(journalPage(items, "60", "1")).toMatchObject({ current: 3, pages: 3, target: "60" });
  expect(journalPage(items, "absent", "999").plays.length).toBe(5);
  expect(journalPage([], "absent", "-10")).toMatchObject({ current: 1, pages: 0, target: undefined, plays: [] });
});

it("n'invente aucun vainqueur ni le mode de victoire historique", () => {
  const scores = [
    { score: 1, won: true, player: { name: "A" } },
    { score: 12, won: false, player: { name: "B" } },
  ];
  expect(journalResult([])).toBe("Partie enregistrée");
  expect(journalResult(scores)).toBe("A gagne"); // un score bas peut gagner
  expect(journalResult(scores.map(s => ({ ...s, won: true })))).toBe("Victoire partagée");
  expect(journalResult(scores.map(s => ({ ...s, won: false })))).toBe("Partie enregistrée");
});
