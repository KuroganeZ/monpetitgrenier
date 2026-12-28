import { describe, expect, it } from "vitest";
import { bilanPeriod, buildBilan, formatBilanTime, type BilanPlay } from "./bilan";

function play(gameId: string, playedAt: string, durationSeconds: number | null): BilanPlay {
  return { gameId, playedAt: new Date(playedAt), durationSeconds,
    game: { name: gameId, imageUrl: null, thumbnailUrl: null } };
}
const now = new Date("2026-12-28T15:00:00Z");
const plays = [
  play("Root", "2026-12-02T18:00:00Z", 3600),
  play("Root", "2026-10-04T18:00:00Z", null),
  play("Arcs", "2026-11-04T18:00:00Z", 7200),
  play("Harmonies", "2026-08-04T18:00:00Z", null),
  play("Eclipse", "2026-03-04T18:00:00Z", 1800),
  play("Ancien", "2025-12-04T18:00:00Z", 600),
  play("Futur", "2026-12-31T18:00:00Z", 600),
];

describe("Bilan", () => {
  it("agrège les durées renseignées seulement et le top de la période", () => {
    const data = buildBilan(plays, "3", now);
    expect(data.total).toBe(3);
    expect(data.distinct).toBe(2);
    expect(data.measured).toBe(2);
    expect(data.seconds).toBe(10800);
    expect(data.averageSeconds).toBe(5400);
    expect(data.top.map(g => [g.id, g.count])).toEqual([["Root", 2], ["Arcs", 1]]);
    expect(data.months.map(m => m.count)).toEqual([1, 1, 1]);
  });
  it("garde les mois vides, y compris au début de l’année", () => {
    const six = buildBilan(plays, "6", now);
    expect(six.total).toBe(4);
    expect(six.months.map(m => m.count)).toEqual([0, 1, 0, 1, 1, 1]);
    const year = buildBilan(plays, "year", now);
    expect(year.total).toBe(5);
    expect(year.measured).toBe(3);
    expect(year.months).toHaveLength(12);
    expect(year.months.map(m => m.count)).toEqual([0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1]);
    expect(year.months.slice(6)).toEqual(six.months);
  });
  it("ne transforme pas l'absence de chronomètre en durée moyenne nulle", () => {
    const unknown = buildBilan([play("Root", "2026-12-01T10:00:00Z", null)], "3", now);
    expect(unknown.measured).toBe(0);
    expect(unknown.averageSeconds).toBeNull();
    expect(buildBilan([], "6", now).months.every(m => m.count === 0)).toBe(true);
  });
  it("compte le changement de mois et d'année à l'heure de Paris", () => {
    const data = buildBilan([play("Root", "2026-12-31T23:15:00Z", 60)], "year", new Date("2027-01-01T01:00:00Z"));
    expect(data.year).toBe(2027);
    expect(data.total).toBe(1);
    expect(data.months).toHaveLength(1);
  });
  it("formatte les temps réels et sécurise les paramètres de période", () => {
    expect(formatBilanTime(5400)).toBe("1 h 30");
    expect(formatBilanTime(0)).toBe("0 min");
    expect(formatBilanTime(3660)).toBe("1 h 01");
    expect(bilanPeriod("x")).toBe("6");
    expect(bilanPeriod("year")).toBe("year");
  });
});
