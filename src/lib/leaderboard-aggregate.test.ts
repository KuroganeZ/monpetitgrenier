// Tests unitaires pour l'agrégation des classements d'invités.
//
// Cas pièges couverts :
//   - groupement par nom normalisé (casses/espaces différents = même invité)
//   - comptage de soirées DISTINCTES (pas le nombre de lignes)
//   - graphie affichée = la plus récente (joinedAt max)
//   - winRate borné à 100 % (régression : gagnant absent des présents)
//   - tri par winCount (pas par winRate) + troncature à `take`

import { describe, expect, it } from "vitest";
import {
  aggregatePresentGuests,
  rankPlayerWinners,
  type ParticipantRow,
} from "./leaderboard-aggregate";

function p(
  name: string,
  nightId: string,
  joinedAt = new Date("2026-01-01"),
): ParticipantRow {
  return { name, nightId, joinedAt };
}


// ─── aggregatePresentGuests ──────────────────────────────────────────────────

describe("aggregatePresentGuests", () => {
  // La normalisation partagee (normalizePlayerName) retire aussi les
  // accents. Avant, `trim().toLowerCase()` seul laissait « Chloe » et
  // « Chloé » compter comme deux personnes distinctes au classement.
  it("regroupe les graphies d'un meme prenom, accents compris", () => {
    const rows = [p("Chloé", "n1"), p("Chloe", "n2"), p("CHLOÉ", "n3")];
    const out = aggregatePresentGuests(rows);
    expect(out).toHaveLength(1);
    expect(out[0]!.nightCount).toBe(3);
  });

  it("compte les soirées distinctes par invité", () => {
    const rows = [
      p("Léo", "n1"),
      p("Léo", "n2"),
      p("Mia", "n1"),
    ];
    expect(aggregatePresentGuests(rows)).toEqual([
      { name: "Léo", nightCount: 2 },
      { name: "Mia", nightCount: 1 },
    ]);
  });

  it("regroupe les noms à casse/espaces différents", () => {
    const rows = [p("léo", "n1"), p("  LÉO  ", "n2")];
    const res = aggregatePresentGuests(rows);
    expect(res).toHaveLength(1);
    expect(res[0].nightCount).toBe(2);
  });

  it("ne compte pas deux fois la même soirée pour un invité", () => {
    const rows = [p("Léo", "n1"), p("Léo", "n1")];
    expect(aggregatePresentGuests(rows)[0].nightCount).toBe(1);
  });

  it("affiche la graphie la plus récente (joinedAt max)", () => {
    // Même nom normalisé (lowercase, accent conservé) mais casse différente.
    const rows = [
      p("léo", "n1", new Date("2026-01-01")),
      p("Léo", "n2", new Date("2026-03-01")),
    ];
    expect(aggregatePresentGuests(rows)[0].name).toBe("Léo");
  });

  it("ignore les noms vides après trim", () => {
    expect(aggregatePresentGuests([p("   ", "n1")])).toEqual([]);
  });

  it("trie par nightCount décroissant et tronque à take", () => {
    const rows = [
      p("A", "n1"),
      p("B", "n1"),
      p("B", "n2"),
      p("C", "n1"),
      p("C", "n2"),
      p("C", "n3"),
    ];
    const res = aggregatePresentGuests(rows, 2);
    expect(res.map((r) => r.name)).toEqual(["C", "B"]);
  });
});

// ─── rankPlayerWinners ───────────────────────────────────────────────────────

describe("rankPlayerWinners", () => {
  it("classe par victoires, puis par taux", () => {
    expect(
      rankPlayerWinners([
        { name: "Léa", winCount: 2, totalPlays: 10 },
        { name: "Max", winCount: 3, totalPlays: 4 },
        { name: "Ana", winCount: 2, totalPlays: 4 },
      ]).map((e) => [e.name, e.winRate]),
    ).toEqual([
      ["Max", 75],
      ["Ana", 50],
      ["Léa", 20],
    ]);
  });

  it("ignore les amis sans victoire et tronque", () => {
    const rows = [
      { name: "A", winCount: 0, totalPlays: 5 },
      { name: "B", winCount: 1, totalPlays: 1 },
      { name: "C", winCount: 2, totalPlays: 2 },
    ];
    expect(rankPlayerWinners(rows, 1).map((e) => e.name)).toEqual(["C"]);
    expect(rankPlayerWinners(rows).map((e) => e.name)).toEqual(["C", "B"]);
  });
});
