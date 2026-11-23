import { describe, expect, it } from "vitest";
import { needsRecap, shouldRemindRecap } from "./night-recap";

const now = new Date("2026-11-14T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const night = (over: Partial<Parameters<typeof needsRecap>[0]> = {}) => ({
  date: daysAgo(1),
  datePending: false,
  recapClosedAt: null,
  anyPlayed: false,
  ...over,
});

describe("needsRecap", () => {
  it("attend un bilan après une soirée terminée", () => {
    expect(needsRecap(night(), now)).toBe(true);
  });

  it("n'attend rien d'une soirée pas encore finie", () => {
    expect(needsRecap(night({ date: new Date(now.getTime() - 3_600_000) }), now)).toBe(false);
    expect(needsRecap(night({ date: daysAgo(-2) }), now)).toBe(false);
  });

  it("n'attend plus rien une fois le bilan fait ou commencé", () => {
    expect(needsRecap(night({ recapClosedAt: now }), now)).toBe(false);
    expect(needsRecap(night({ anyPlayed: true }), now)).toBe(false);
  });

  it("ignore une soirée dont la date n'est pas fixée", () => {
    expect(needsRecap(night({ datePending: true }), now)).toBe(false);
  });
});

describe("shouldRemindRecap", () => {
  it("rappelle les soirées des deux dernières semaines", () => {
    expect(shouldRemindRecap(night({ date: daysAgo(13) }), now)).toBe(true);
  });

  it("ne relance plus les vieilles soirées", () => {
    expect(shouldRemindRecap(night({ date: daysAgo(20) }), now)).toBe(false);
  });
});
