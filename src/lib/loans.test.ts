import { describe, expect, it } from "vitest";
import { formatLoanAge, loanAge } from "./loans";
import { lendGameSchema } from "./validation/loan";

const NOW = new Date("2026-11-02T18:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

describe("loanAge", () => {
  it("compte les jours entiers écoulés", () => {
    expect(loanAge(daysAgo(0), NOW)).toEqual({ days: 0, overdue: false });
    expect(loanAge(daysAgo(12), NOW)).toEqual({ days: 12, overdue: false });
  });

  it("signale un prêt qui traîne au-delà de 30 jours", () => {
    expect(loanAge(daysAgo(30), NOW).overdue).toBe(false);
    expect(loanAge(daysAgo(31), NOW).overdue).toBe(true);
    expect(loanAge(daysAgo(47), NOW)).toEqual({ days: 47, overdue: true });
  });

  it("ne descend jamais sous zéro", () => {
    expect(loanAge(new Date(NOW.getTime() + 3_600_000), NOW).days).toBe(0);
  });
});

describe("formatLoanAge", () => {
  it("dit la durée en toutes lettres", () => {
    expect(formatLoanAge(0)).toBe("depuis aujourd'hui");
    expect(formatLoanAge(47)).toBe("depuis 47 j");
  });
});

describe("lendGameSchema", () => {
  const valid = {
    gameId: "g1",
    borrowerName: "  Hugo ",
    lentAt: new Date().toISOString(),
  };

  it("accepte un prêt d'aujourd'hui et nettoie le prénom", () => {
    const parsed = lendGameSchema.parse(valid);
    expect(parsed.borrowerName).toBe("Hugo");
  });

  it("refuse un prénom vide ou trop long", () => {
    expect(
      lendGameSchema.safeParse({ ...valid, borrowerName: "  " }).success,
    ).toBe(false);
    expect(
      lendGameSchema.safeParse({ ...valid, borrowerName: "x".repeat(41) })
        .success,
    ).toBe(false);
  });

  it("refuse une date invalide ou dans le futur", () => {
    expect(
      lendGameSchema.safeParse({ ...valid, lentAt: "pas une date" }).success,
    ).toBe(false);
    const nextWeek = new Date(Date.now() + 7 * 86_400_000).toISOString();
    expect(
      lendGameSchema.safeParse({ ...valid, lentAt: nextWeek }).success,
    ).toBe(false);
  });
});
