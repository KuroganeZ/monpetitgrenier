// Le tour de jeu d'une partie en cours : joueur suivant, manches, durée.

import { describe, expect, it } from "vitest";
import { clampTurn, elapsedLabel, nextTurn, startTurn } from "./live-turn";

describe("tour de jeu", () => {
  it("passe au joueur suivant, et change de manche au retour du premier", () => {
    let t = startTurn(1); // 3 joueurs, le deuxième commence
    t = nextTurn(t, 3);
    expect(t).toEqual({ index: 2, first: 1, round: 1 });
    t = nextTurn(t, 3);
    expect(t).toEqual({ index: 0, first: 1, round: 1 });
    t = nextTurn(t, 3);
    expect(t).toEqual({ index: 1, first: 1, round: 2 });
  });

  it("ramène un tour gardé dans les bornes si des joueurs ont été retirés", () => {
    expect(clampTurn({ index: 4, first: 3, round: 2 }, 2)).toEqual({ index: 1, first: 1, round: 2 });
    expect(clampTurn(null, 3)).toBeNull();
    expect(clampTurn({ index: 0, first: 0, round: 1 }, 0)).toBeNull();
  });

  it("dit depuis quand la partie a commencé", () => {
    const start = "2026-12-01T20:00:00.000Z";
    const at = (min: number) => Date.parse(start) + min * 60_000;
    expect(elapsedLabel(start, at(0.5))).toBeNull();
    expect(elapsedLabel(start, at(42))).toBe("il y a 42 min");
    expect(elapsedLabel(start, at(65))).toBe("il y a 1 h 05");
    expect(elapsedLabel("pas une date", at(5))).toBeNull();
  });
});
