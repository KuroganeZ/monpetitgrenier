import { describe, expect, it } from "vitest";
import {
  friendGames,
  mergeBlocker,
  neverTriedGames,
  playerCountsLine,
  winRate,
} from "./player-stats";
import { mergePlayersSchema, playerNameSchema } from "./validation/player";

describe("playerCountsLine", () => {
  it("dit quand il n'y a encore rien", () => {
    expect(playerCountsLine({ playCount: 0, winCount: 0 })).toBe(
      "Pas encore de partie",
    );
  });

  it("accorde au singulier et au pluriel", () => {
    expect(playerCountsLine({ playCount: 1, winCount: 1 })).toBe(
      "1 partie · 1 victoire",
    );
    expect(playerCountsLine({ playCount: 12, winCount: 4 })).toBe(
      "12 parties · 4 victoires",
    );
  });

  it("n'affiche pas « 0 victoire »", () => {
    expect(playerCountsLine({ playCount: 5, winCount: 0 })).toBe("5 parties");
  });
});

describe("winRate", () => {
  it("se tait sous trois parties", () => {
    expect(winRate({ playCount: 1, winCount: 1 })).toBeNull();
    expect(winRate({ playCount: 2, winCount: 1 })).toBeNull();
  });

  it("arrondit au pourcent", () => {
    expect(winRate({ playCount: 3, winCount: 1 })).toBe(33);
    expect(winRate({ playCount: 3, winCount: 2 })).toBe(67);
  });
});

describe("mergeBlocker", () => {
  it("laisse passer deux fiches qui ne se sont jamais croisées", () => {
    expect(mergeBlocker("Chloe", "Chloé", 0)).toBeNull();
  });

  it("refuse deux personnes qui étaient à la même table", () => {
    expect(mergeBlocker("Marc", "Marco", 1)).toBe(
      "Marc et Marco ont joué une partie ensemble : ce sont deux personnes différentes.",
    );
    expect(mergeBlocker("Marc", "Marco", 3)).toContain("3 parties ensemble");
  });
});

describe("playerNameSchema", () => {
  it("rogne et refuse le vide", () => {
    expect(playerNameSchema.parse({ name: "  Léa " }).name).toBe("Léa");
    expect(playerNameSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("plafonne à 40 caractères", () => {
    expect(playerNameSchema.safeParse({ name: "a".repeat(41) }).success).toBe(
      false,
    );
  });
});

describe("mergePlayersSchema", () => {
  it("refuse de fusionner quelqu'un avec lui-même", () => {
    const r = mergePlayersSchema.safeParse({ sourceId: "a", targetId: "a" });
    expect(r.success).toBe(false);
  });

  it("exige une cible", () => {
    const r = mergePlayersSchema.safeParse({ sourceId: "a", targetId: "" });
    expect(r.success).toBe(false);
  });
});

describe("friendGames", () => {
  const game = (id: string, name = id) => ({
    id,
    name,
    imageUrl: null,
    thumbnailUrl: null,
  });

  it("classe par parties, puis par victoires", () => {
    const games = friendGames([
      { won: false, game: game("a") },
      { won: true, game: game("b") },
      { won: false, game: game("b") },
      { won: true, game: game("c") },
      { won: true, game: game("c") },
    ]);
    expect(games.map((g) => [g.id, g.plays, g.wins])).toEqual([
      ["c", 2, 2],
      ["b", 2, 1],
      ["a", 1, 0],
    ]);
  });
});

describe("neverTriedGames", () => {
  it("garde les jeux jamais joués, tes mieux notés d'abord", () => {
    const games = neverTriedGames(
      [
        { id: "joue", rating: 10, bggRating: 8 },
        { id: "moyen", rating: 6, bggRating: 7 },
        { id: "adore", rating: 9, bggRating: 6 },
        { id: "sans-note", rating: null, bggRating: 8 },
      ],
      new Set(["joue"]),
    );
    expect(games.map((g) => g.id)).toEqual(["adore", "moyen", "sans-note"]);
  });
});
