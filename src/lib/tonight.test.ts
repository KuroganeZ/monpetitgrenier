import { describe, expect, it } from "vitest";
import { pickTonight, type TonightGame } from "./tonight";

function game(over: Partial<TonightGame> & { id: string }): TonightGame {
  return {
    name: over.id,
    minPlayers: 2,
    maxPlayers: 6,
    complexity: 2,
    durationMin: 30,
    durationMax: 60,
    neverPlayed: false,
    isRecentlyPlayed: false,
    ...over,
  };
}

describe("pickTonight", () => {
  it("exclut les jeux hors nombre de joueurs", () => {
    const games = [
      game({ id: "duo", minPlayers: 2, maxPlayers: 2 }),
      game({ id: "groupe", minPlayers: 4, maxPlayers: 8 }),
    ];
    expect(pickTonight(games, { players: 5, maxMinutes: null, mood: "tous", envie: "tous" }).map((g) => g.id)).toEqual(["groupe"]);
  });

  it("exclut les jeux trop longs mais garde durée inconnue", () => {
    const games = [
      game({ id: "long", durationMax: 120 }),
      game({ id: "court", durationMax: 45 }),
      game({ id: "inconnu", durationMin: null, durationMax: null }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: 60, mood: "tous", envie: "tous" }).map((g) => g.id);
    expect(ids).toContain("court");
    expect(ids).toContain("inconnu");
    expect(ids).not.toContain("long");
  });

  it("filtre par humeur avec chevauchement aux bornes et tolère complexité nulle", () => {
    const games = [
      game({ id: "party", complexity: 1.2 }),
      game({ id: "pivot", complexity: 2 }),
      game({ id: "lourd", complexity: 3.8 }),
      game({ id: "sans", complexity: null }),
    ];
    const q = { players: 3, maxMinutes: null, envie: "tous" as const };
    expect(pickTonight(games, { ...q, mood: "leger" }).map((g) => g.id)).toEqual(
      expect.arrayContaining(["party", "pivot", "sans"]),
    );
    expect(pickTonight(games, { ...q, mood: "expert" }).map((g) => g.id)).toEqual(
      expect.arrayContaining(["lourd", "sans"]),
    );
    expect(pickTonight(games, { ...q, mood: "expert" }).map((g) => g.id)).not.toContain("party");
  });

  it("« valeur sûre » remonte les déjà-joués sans exclure les autres", () => {
    const games = [
      game({ id: "neuf", neverPlayed: true }),
      game({ id: "classique", neverPlayed: false }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "sur" }).map((g) => g.id);
    expect(ids).toEqual(["classique", "neuf"]);
  });

  it("« nouveauté » remonte les jamais-sortis", () => {
    const games = [
      game({ id: "classique", neverPlayed: false }),
      game({ id: "neuf", neverPlayed: true }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "nouveaute" }).map((g) => g.id);
    expect(ids).toEqual(["neuf", "classique"]);
  });

  it("à préférence égale, applique le score (variété puis simplicité)", () => {
    const games = [
      game({ id: "recent", isRecentlyPlayed: true, complexity: 1 }),
      game({ id: "complexe", complexity: 3 }),
      game({ id: "simple", complexity: 1.5 }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "tous" }).map((g) => g.id);
    expect(ids).toEqual(["simple", "complexe", "recent"]);
  });
});
