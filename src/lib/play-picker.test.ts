// L'écran « Une partie » : le mode dans l'URL, la recherche, les jeux
// récents et le record de chaque jeu.

import { describe, expect, it } from "vitest";
import type { ScoreDirection } from "@prisma/client";
import {
  matchesQuery,
  otherMode,
  parsePlayMode,
  pickRecentGames,
  pickRecords,
  playHref,
  type ScoreRow,
} from "./play-picker";

describe("mode", () => {
  it("vaut « direct » par défaut et pour toute valeur inconnue", () => {
    expect(parsePlayMode(undefined)).toBe("direct");
    expect(parsePlayMode("n'importe")).toBe("direct");
    expect(parsePlayMode("direct")).toBe("direct");
    expect(parsePlayMode("fini")).toBe("fini");
  });

  it("mène au compteur ou à la feuille « déjà fini »", () => {
    expect(playHref("direct", "g1")).toBe("/parties/en-cours?jeu=g1");
    expect(playHref("fini", "g1")).toBe("/parties/nouvelle?jeu=g1");
    expect(otherMode("direct")).toBe("fini");
    expect(otherMode("fini")).toBe("direct");
  });
});

describe("matchesQuery", () => {
  it("cherche sans casse ni accents, et tout passe sans recherche", () => {
    expect(matchesQuery("Éclipse", "eclipse")).toBe(true);
    expect(matchesQuery("Les Aventuriers du Rail", "  RAIL ")).toBe(true);
    expect(matchesQuery("Azul", "catan")).toBe(false);
    expect(matchesQuery("Azul", "   ")).toBe(true);
  });
});

describe("pickRecentGames", () => {
  it("garde les derniers joués, du plus récent au plus ancien", () => {
    const games = ["a", "b", "c", "d"].map((id) => ({ id }));
    const last = new Map([
      ["a", { lastPlayedAt: new Date("2026-10-01") }],
      ["c", { lastPlayedAt: new Date("2026-11-20") }],
      ["d", { lastPlayedAt: new Date("2026-11-01") }],
    ]);
    expect(pickRecentGames(games, last).map((g) => g.id)).toEqual(["c", "d", "a"]);
    expect(pickRecentGames(games, last, 2).map((g) => g.id)).toEqual(["c", "d"]);
  });
});

describe("pickRecords", () => {
  const row = (gameId: string, score: number, day: string, playerName: string): ScoreRow => ({
    gameId,
    score,
    playedAt: new Date(day),
    playerName,
  });
  const directions = new Map<string, ScoreDirection>([
    ["haut", "HIGHEST"],
    ["bas", "LOWEST"],
    ["coop", "COOP"],
  ]);

  it("prend le meilleur score selon le sens de victoire de chaque jeu", () => {
    const records = pickRecords(
      [
        row("haut", 80, "2026-01-01", "Ana"),
        row("haut", 120, "2026-02-01", "Bob"),
        row("bas", 30, "2026-01-01", "Ana"),
        row("bas", 12, "2026-03-01", "Cleo"),
        row("coop", 99, "2026-01-01", "Ana"),
        row("inconnu", 5, "2026-01-01", "Ana"),
      ],
      directions,
    );
    expect(records.get("haut")).toEqual({ playerName: "Bob", score: 120 });
    expect(records.get("bas")).toEqual({ playerName: "Cleo", score: 12 });
    expect(records.has("coop")).toBe(false);
    expect(records.has("inconnu")).toBe(false);
  });

  it("à égalité, le record reste à celui qui l'a fait d'abord", () => {
    const records = pickRecords(
      [row("haut", 100, "2026-05-01", "Bob"), row("haut", 100, "2026-01-01", "Ana")],
      directions,
    );
    expect(records.get("haut")?.playerName).toBe("Ana");
  });
});
