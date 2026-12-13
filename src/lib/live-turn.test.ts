// Le tour de jeu d'une partie en cours : joueur suivant, manches, durée.

import { describe, expect, it } from "vitest";
import { previousTurn, toggleClock, resumeClock, elapsedMs, timeLabel, clampTurn, elapsedLabel, nextTurn, startTurn } from "./live-turn";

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

describe("chronomètre et corrections", () => {
  it("ignore les pauses même après rechargement", () => {
    const paused = toggleClock({ accumulated: 0, since: 500 }, 1800);
    const restored = resumeClock(JSON.parse(JSON.stringify(paused)), undefined, 9000);
    expect(elapsedMs(restored, 9000)).toBe(1300);
    expect(elapsedMs(toggleClock(restored, 9000), 9800)).toBe(2100);
  });
  it("reprend un ancien brouillon et protège des horloges décalées", () => {
    const old = resumeClock(undefined, new Date(5000).toISOString(), 9000);
    expect(elapsedMs(old, 9000)).toBe(4000);
    expect(elapsedMs(old, 1000)).toBe(0);
    expect(timeLabel(3661)).toBe("01:01:01");
  });
  it("revient à la manche précédente sans dépasser le premier tour", () => {
    const first = startTurn(2);
    expect(previousTurn(first, 3)).toEqual(first);
    const last = { ...first, index: 1 };
    expect(previousTurn(nextTurn(last, 3), 3)).toEqual(last);
  });
});
