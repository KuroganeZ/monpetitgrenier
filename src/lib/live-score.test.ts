import { describe, expect, it } from "vitest";
import {
  beatsRecord,
  defaultMode,
  deltaTo,
  logEvent,
  MAX_EVENTS,
  roundCells,
  roundCount,
  scoreSeries,
  signed,
  soleLeader,
  undoLast,
} from "./live-score";

describe("journal", () => {
  it("ignore un écart nul et oublie les plus anciens coups", () => {
    expect(logEvent([], { key: "a", delta: 0, round: 1 })).toEqual([]);
    const full = Array.from({ length: MAX_EVENTS }, () => ({ key: "a", delta: 1, round: 1 }));
    const next = logEvent(full, { key: "b", delta: 2, round: 1 });
    expect(next).toHaveLength(MAX_EVENTS);
    expect(next.at(-1)).toEqual({ key: "b", delta: 2, round: 1 });
  });
  it("annule le dernier coup", () => {
    const events = [{ key: "a", delta: 1, round: 1 }, { key: "b", delta: 5, round: 1 }];
    expect(undoLast(events)).toEqual({ events: [events[0]], undone: events[1] });
    expect(undoLast([])).toEqual({ events: [], undone: null });
  });
});

describe("manches", () => {
  const events = [
    { key: "a", delta: 3, round: 1 },
    { key: "a", delta: 2, round: 1 },
    { key: "b", delta: 4, round: 2 },
  ];
  it("compte les manches du journal et la manche en cours", () => {
    expect(roundCount(events, 1)).toBe(2);
    expect(roundCount(events, 3)).toBe(3);
  });
  it("additionne les points par manche", () => {
    expect(roundCells(events, ["a", "b"], 3)).toEqual({ a: [5, null, null], b: [null, 4, null] });
  });
  it("une saisie devient un écart", () => {
    expect(deltaTo(5, 8)).toBe(3);
    expect(deltaTo(null, 4)).toBe(4);
  });
});

describe("courbe", () => {
  it("part du total d'avant le journal", () => {
    const events = [{ key: "a", delta: 2, round: 1 }, { key: "b", delta: 3, round: 1 }];
    expect(scoreSeries(events, { a: 12, b: 3 })).toEqual({ a: [10, 12, 12], b: [0, 0, 3] });
  });
});

describe("meneur et record", () => {
  it("un seul en tête, sinon personne", () => {
    expect(soleLeader([{ key: "a", score: 4 }, { key: "b", score: 2 }], false)).toBe("a");
    expect(soleLeader([{ key: "a", score: 4 }, { key: "b", score: 2 }], true)).toBe("b");
    expect(soleLeader([{ key: "a", score: 4 }, { key: "b", score: 4 }], false)).toBeNull();
  });
  it("bat le record selon le sens du jeu", () => {
    expect(beatsRecord(50, 42, false)).toBe(true);
    expect(beatsRecord(40, 42, true)).toBe(true);
    expect(beatsRecord(42, 42, false)).toBe(false);
    expect(beatsRecord(50, null, false)).toBe(false);
  });
  it("divers", () => {
    expect(defaultMode(true)).toBe("decompte");
    expect(signed(5)).toBe("+5");
    expect(signed(-3)).toBe("−3");
  });
});
