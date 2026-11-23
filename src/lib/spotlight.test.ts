import { describe, expect, it } from "vitest";
import { pickSpotlight } from "./spotlight";

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));
const game = (id: string, rating: number | null, lastPlayed: number | null) => ({
  id,
  rating,
  lastPlayedAt: lastPlayed == null ? null : day(lastPlayed),
});

describe("pickSpotlight", () => {
  it("renvoie null sans candidat", () => {
    expect(pickSpotlight([], day(0))).toBeNull();
  });

  it("ne pioche que parmi les mieux notés", () => {
    const games = [
      game("a", 10, 5),
      game("b", 9, 5),
      game("c", 2, 5),
      game("d", null, null),
    ];
    const picked = new Set(
      Array.from({ length: 10 }, (_, i) => pickSpotlight(games, day(i), 2)!.id),
    );
    expect([...picked].sort()).toEqual(["a", "b"]);
  });

  it("à note égale, préfère les jeux jamais sortis puis les plus anciens", () => {
    const games = [game("recent", 8, 30), game("ancien", 8, 2), game("jamais", 8, null)];
    const picked = new Set(
      Array.from({ length: 10 }, (_, i) => pickSpotlight(games, day(i), 2)!.id),
    );
    expect([...picked].sort()).toEqual(["ancien", "jamais"]);
  });

  it("garde le même jeu toute la journée, et tourne d'un jour à l'autre", () => {
    const games = [game("a", 10, 1), game("b", 10, 2), game("c", 10, 3)];
    const morning = new Date(Date.UTC(2026, 5, 10, 8));
    const evening = new Date(Date.UTC(2026, 5, 10, 22));
    expect(pickSpotlight(games, morning)).toBe(pickSpotlight(games, evening));
    const week = new Set(
      Array.from({ length: 3 }, (_, i) => pickSpotlight(games, day(i))!.id),
    );
    expect(week.size).toBe(3);
  });
});
