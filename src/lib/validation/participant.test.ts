// Tests unitaires pour les schémas Zod côté invité.
//
// On vérifie les frontières : trim, longueurs max, enums, dates. Ces
// schémas valident des payloads qui franchissent la frontière (formulaires
// invité, Server Actions) — une régression silencieuse y serait coûteuse.

import { describe, expect, it } from "vitest";
import {
  joinNightSchema,
  setAlternativeDateSchema,
  setContributionsSchema,
  setRsvpSchema,
} from "./participant";

describe("joinNightSchema", () => {
  it("accepte un prénom valide et le trim", () => {
    const r = joinNightSchema.parse({ name: "  Léo  " });
    expect(r.name).toBe("Léo");
  });

  it("rejette un prénom vide (après trim)", () => {
    expect(joinNightSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(joinNightSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("rejette au-delà de 30 caractères mais accepte pile 30", () => {
    expect(joinNightSchema.safeParse({ name: "a".repeat(30) }).success).toBe(
      true,
    );
    expect(joinNightSchema.safeParse({ name: "a".repeat(31) }).success).toBe(
      false,
    );
  });
});

describe("setRsvpSchema", () => {
  it("accepte YES, NO, MAYBE", () => {
    expect(setRsvpSchema.safeParse({ rsvp: "YES" }).success).toBe(true);
    expect(setRsvpSchema.safeParse({ rsvp: "NO" }).success).toBe(true);
    expect(setRsvpSchema.safeParse({ rsvp: "MAYBE" }).success).toBe(true);
  });

  it("rejette une valeur hors enum", () => {
    expect(setRsvpSchema.safeParse({ rsvp: "PEUTETRE" }).success).toBe(false);
    expect(setRsvpSchema.safeParse({ rsvp: "" }).success).toBe(false);
  });
});

describe("setAlternativeDateSchema", () => {
  it("accepte une date ISO non vide", () => {
    expect(
      setAlternativeDateSchema.safeParse({ isoDate: "2026-07-01" }).success,
    ).toBe(true);
  });

  it("accepte explicitement null (= retirer la date)", () => {
    expect(setAlternativeDateSchema.safeParse({ isoDate: null }).success).toBe(
      true,
    );
  });

  it("rejette une chaîne vide", () => {
    expect(setAlternativeDateSchema.safeParse({ isoDate: "" }).success).toBe(
      false,
    );
  });
});

describe("setContributionsSchema", () => {
  it("accepte des contributions valides et les trim", () => {
    const r = setContributionsSchema.parse({
      foodContribution: "  Chips  ",
      drinkContribution: "  Bière  ",
    });
    expect(r.foodContribution).toBe("Chips");
    expect(r.drinkContribution).toBe("Bière");
  });

  it("accepte des champs vides (= pas rempli)", () => {
    expect(
      setContributionsSchema.safeParse({
        foodContribution: "",
        drinkContribution: "",
      }).success,
    ).toBe(true);
  });

  it("rejette au-delà de 200 caractères", () => {
    expect(
      setContributionsSchema.safeParse({
        foodContribution: "a".repeat(201),
        drinkContribution: "",
      }).success,
    ).toBe(false);
  });
});
