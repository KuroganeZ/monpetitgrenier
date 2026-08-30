import { describe, expect, it } from "vitest";
import {
  nightResultSentence,
  playedGamesSentence,
  type NightPlayResult,
} from "./night-result";

const base: NightPlayResult = {
  gameName: "Wingspan",
  wasPlayed: true,
  winnerName: null,
  scores: [],
  rating: null,
  playNote: null,
};

describe("nightResultSentence", () => {
  it("ne dit rien d'un jeu proposé mais pas joué", () => {
    expect(nightResultSentence({ ...base, wasPlayed: false })).toBeNull();
  });

  it("annonce le gagnant et son score", () => {
    expect(
      nightResultSentence({
        ...base,
        winnerName: "Marc",
        scores: [
          { name: "Marc", score: 92 },
          { name: "Léa", score: 88 },
        ],
      }),
    ).toBe("Marc l'emporte avec 92 points");
  });

  it("annonce le gagnant sans score quand aucun n'a été saisi", () => {
    expect(nightResultSentence({ ...base, winnerName: "Marc" })).toBe(
      "Marc l'emporte",
    );
  });

  it("annonce le gagnant sans score si le sien manque", () => {
    // Cas réel : le propriétaire désigne un gagnant mais ne saisit que
    // les scores des autres.
    expect(
      nightResultSentence({
        ...base,
        winnerName: "Marc",
        scores: [{ name: "Léa", score: 88 }],
      }),
    ).toBe("Marc l'emporte");
  });

  it("bascule sur le meilleur score quand personne n'est désigné", () => {
    expect(
      nightResultSentence({
        ...base,
        scores: [
          { name: "Léa", score: 88 },
          { name: "Sarah", score: 104 },
        ],
      }),
    ).toBe("Meilleur score : Sarah, 104 points");
  });

  it("reste sobre quand rien n'a été noté", () => {
    expect(nightResultSentence(base)).toBe("Vous y avez joué");
  });
});

describe("playedGamesSentence", () => {
  it("ne dit rien si rien n'a été joué", () => {
    expect(playedGamesSentence([])).toBeNull();
  });

  it("cite un jeu", () => {
    expect(playedGamesSentence(["Wingspan"])).toBe(
      "Ce soir-là, vous avez joué à Wingspan",
    );
  });

  it("cite deux jeux", () => {
    expect(playedGamesSentence(["Wingspan", "Codenames"])).toBe(
      "Ce soir-là, vous avez joué à Wingspan et Codenames",
    );
  });

  it("ponctue correctement au-delà de deux", () => {
    expect(playedGamesSentence(["Wingspan", "Codenames", "Azul"])).toBe(
      "Ce soir-là, vous avez joué à Wingspan, Codenames et Azul",
    );
  });
});
