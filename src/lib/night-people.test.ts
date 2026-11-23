import { describe, expect, it } from "vitest";
import { carnetName, playScoreRows } from "./night-people";

describe("carnetName", () => {
  it("retire le suffixe d'un homonyme de la même soirée", () => {
    expect(carnetName("Alex (2)")).toBe("Alex");
    expect(carnetName(" Léa (12) ")).toBe("Léa");
  });

  it("laisse un prénom ordinaire intact", () => {
    expect(carnetName("Jean-Charles")).toBe("Jean-Charles");
    expect(carnetName("Marc (le grand)")).toBe("Marc (le grand)");
  });
});

describe("playScoreRows", () => {
  it("donne une ligne par joueur, la victoire et le score", () => {
    expect(
      playScoreRows({
        players: [
          { participantId: "p1", playerId: "a" },
          { participantId: "p2", playerId: "b" },
        ],
        winnerParticipantId: "p2",
        scores: [{ participantId: "p2", score: 42 }],
      }),
    ).toEqual([
      { playerId: "a", won: false, score: null },
      { playerId: "b", won: true, score: 42 },
    ]);
  });

  it("fusionne deux invités rattachés au même ami", () => {
    expect(
      playScoreRows({
        players: [
          { participantId: "p1", playerId: "a" },
          { participantId: "p3", playerId: "a" },
        ],
        winnerParticipantId: "p3",
        scores: [],
      }),
    ).toEqual([{ playerId: "a", won: true, score: null }]);
  });
});
