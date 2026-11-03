import { describe, expect, it } from "vitest";
import {
  NIGHT_DURATION_MS,
  hasNightStarted,
  isNightInProgress,
  isNightSoon,
  isNightOver,
} from "./night-window";

// Soirée de référence : vendredi 20h00.
const START = new Date("2026-09-11T20:00:00.000Z");

/** Décale l'horloge par rapport au début de la soirée. */
function at(offsetMs: number): Date {
  return new Date(START.getTime() + offsetMs);
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe("hasNightStarted", () => {
  it("est faux la veille", () => {
    expect(hasNightStarted(START, at(-24 * HOUR))).toBe(false);
  });

  it("est faux cinq minutes avant", () => {
    expect(hasNightStarted(START, at(-5 * MINUTE))).toBe(false);
  });

  it("est vrai à l'heure pile", () => {
    expect(hasNightStarted(START, at(0))).toBe(true);
  });

  it("reste vrai trois mois plus tard", () => {
    expect(hasNightStarted(START, at(90 * 24 * HOUR))).toBe(true);
  });
});

describe("isNightOver", () => {
  it("est faux avant le début", () => {
    expect(isNightOver(START, at(-5 * MINUTE))).toBe(false);
  });

  // LE cas qui échouait : `date < now` fermait tout à 20h01.
  it("est faux une minute après le début", () => {
    expect(isNightOver(START, at(1 * MINUTE))).toBe(false);
  });

  it("est faux pour un retardataire de 21h30", () => {
    expect(isNightOver(START, at(90 * MINUTE))).toBe(false);
  });

  it("est faux sept heures après (3h du matin)", () => {
    expect(isNightOver(START, at(7 * HOUR))).toBe(false);
  });

  it("est vrai pile à la fin de la fenêtre", () => {
    expect(isNightOver(START, at(NIGHT_DURATION_MS))).toBe(true);
  });

  it("est vrai le lendemain matin", () => {
    expect(isNightOver(START, at(14 * HOUR))).toBe(true);
  });
});

describe("isNightInProgress", () => {
  it("est faux avant le début", () => {
    expect(isNightInProgress(START, at(-1 * MINUTE))).toBe(false);
  });

  it("est vrai pendant la soirée", () => {
    expect(isNightInProgress(START, at(2 * HOUR))).toBe(true);
  });

  it("est faux une fois terminée", () => {
    expect(isNightInProgress(START, at(9 * HOUR))).toBe(false);
  });
});

describe("les deux notions ne basculent pas au même instant", () => {
  // C'est tout l'objet du module : entre les deux, il y a la soirée.
  it("laisse une fenêtre où elle a commencé sans être finie", () => {
    const pendant = at(30 * MINUTE);
    expect(hasNightStarted(START, pendant)).toBe(true);
    expect(isNightOver(START, pendant)).toBe(false);
  });
});

describe("isNightSoon", () => {
  const NOW = new Date("2026-11-03T12:00:00Z");
  const inDays = (d: number) => new Date(NOW.getTime() + d * 86_400_000);

  it("garde le billet pour une soirée dans la semaine", () => {
    expect(isNightSoon(inDays(1), NOW)).toBe(true);
    expect(isNightSoon(inDays(7), NOW)).toBe(true);
  });

  it("le retire pour une soirée plus lointaine", () => {
    expect(isNightSoon(inDays(8), NOW)).toBe(false);
  });
});
