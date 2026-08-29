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
  aggregateWinningGuests,
  type ParticipantRow,
  type PlayedByNightRow,
  type WinnerRow,
} from "./leaderboard-aggregate";

function p(
  name: string,
  nightId: string,
  joinedAt = new Date("2026-01-01"),
): ParticipantRow {
  return { name, nightId, joinedAt };
}

function w(name: string | null): WinnerRow {
  return { winnerParticipant: name == null ? null : { name } };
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

// ─── aggregateWinningGuests ──────────────────────────────────────────────────

describe("aggregateWinningGuests", () => {
  it("compte les victoires et calcule le winRate", () => {
    const winners: WinnerRow[] = [w("Léo"), w("Léo"), w("Mia")];
    const participants = [p("Léo", "n1"), p("Mia", "n1")];
    const played: PlayedByNightRow[] = [{ nightId: "n1", count: 4 }];

    const res = aggregateWinningGuests(winners, participants, played);
    const leo = res.find((r) => r.name === "Léo")!;
    expect(leo.winCount).toBe(2);
    expect(leo.totalPlays).toBe(4);
    expect(leo.winRate).toBe(50);
  });

  it("borne le winRate à 100 quand le gagnant est absent des présents", () => {
    // Léo a gagné 2 parties mais n'a jamais répondu YES/MAYBE → totalPlays
    // sous-estimé. Régression historique : winRate dépassait 100%.
    const winners: WinnerRow[] = [w("Léo"), w("Léo")];
    const participants = [p("Léo", "n1")]; // 1 soirée présent
    const played: PlayedByNightRow[] = [{ nightId: "n1", count: 1 }];

    const res = aggregateWinningGuests(winners, participants, played);
    expect(res[0].winRate).toBe(100); // 2/1 = 200% → borné à 100
  });

  it("met winRate à 0 quand totalPlays = 0", () => {
    const winners: WinnerRow[] = [w("Léo")];
    const res = aggregateWinningGuests(winners, [], []);
    expect(res[0].totalPlays).toBe(0);
    expect(res[0].winRate).toBe(0);
  });

  it("regroupe les victoires par nom normalisé", () => {
    const winners: WinnerRow[] = [w("léo"), w("  LÉO ")];
    const res = aggregateWinningGuests(winners, [], []);
    expect(res).toHaveLength(1);
    expect(res[0].winCount).toBe(2);
  });

  it("ignore les parties sans gagnant (coop / non saisi)", () => {
    const winners: WinnerRow[] = [w(null), w("Léo")];
    const res = aggregateWinningGuests(winners, [], []);
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("Léo");
  });

  it("cumule totalPlays sur toutes les soirées où l'invité était présent", () => {
    const winners: WinnerRow[] = [w("Léo")];
    const participants = [p("Léo", "n1"), p("Léo", "n2")];
    const played: PlayedByNightRow[] = [
      { nightId: "n1", count: 3 },
      { nightId: "n2", count: 2 },
    ];
    expect(aggregateWinningGuests(winners, participants, played)[0].totalPlays).toBe(
      5,
    );
  });

  it("trie par winCount décroissant et tronque à take", () => {
    const winners: WinnerRow[] = [
      w("A"),
      w("B"),
      w("B"),
      w("C"),
      w("C"),
      w("C"),
    ];
    const res = aggregateWinningGuests(winners, [], [], 2);
    expect(res.map((r) => r.name)).toEqual(["C", "B"]);
  });
});
