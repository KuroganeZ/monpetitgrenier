// Tests du schéma de la note posée d'un geste (Server Action setRatingAction)
// et du prérempli de l'étape « Vérifie » d'un import BGG.

import { describe, expect, it } from "vitest";
import type { BggGameDetails } from "@/lib/bgg-parse";
import {
  bggDetailsToFormValues,
  gameFormSchema,
  gameRatingSchema,
  defaultGameFormValues,
} from "./game";
import { bulkRatingSchema } from "./bulk";

describe("gameRatingSchema", () => {
  it("accepte une note de 1 à 10 par pas de 0,5", () => {
    for (const rating of [1, 1.5, 2, 5, 8.5, 9, 9.5, 10]) {
      expect(gameRatingSchema.safeParse({ gameId: "g1", rating }).success).toBe(
        true,
      );
    }
  });

  it("accepte null pour effacer la note", () => {
    expect(
      gameRatingSchema.safeParse({ gameId: "g1", rating: null }).success,
    ).toBe(true);
  });

  it("rejette les valeurs hors bornes et hors demi-point", () => {
    for (const rating of [0, 0.5, 11, 10.5, 3.25, 8.49, NaN, Infinity, "8,5"]) {
      expect(gameRatingSchema.safeParse({ gameId: "g1", rating }).success).toBe(
        false,
      );
    }
  });

  it("applique le même contrat au formulaire et à la sélection multiple", () => {
    for (const value of [1, 8.5, 10, null]) {
      expect(gameFormSchema.safeParse({ ...defaultGameFormValues, name: "Test", rating: value }).success).toBe(true);
      expect(bulkRatingSchema.safeParse(value).success).toBe(true);
    }
    for (const value of [0.5, 8.25, 10.5, "8,5"]) {
      expect(gameFormSchema.safeParse({ ...defaultGameFormValues, name: "Test", rating: value }).success).toBe(false);
      expect(bulkRatingSchema.safeParse(value).success).toBe(false);
    }
  });

  it("rejette un jeu sans identifiant", () => {
    expect(gameRatingSchema.safeParse({ gameId: "", rating: 4 }).success).toBe(
      false,
    );
  });
});

describe("bggDetailsToFormValues", () => {
  const details: BggGameDetails = {
    bggId: 9209,
    name: "Ticket to Ride",
    alternateNames: ["Les Aventuriers du Rail"],
    yearPublished: 2004,
    isExpansion: false,
    usersRated: 1000,
    bggRating: 7.4,
    bestPlayers: [],
    description: "Des trains.",
    imageUrl: "https://example.com/ttr.jpg",
    thumbnailUrl: "https://example.com/ttr-t.jpg",
    minPlayers: 2,
    maxPlayers: 5,
    minPlayTime: 30,
    maxPlayTime: 60,
    minAge: 8,
    complexity: 1.8345,
    publisher: "Days of Wonder",
    designer: "Alan R. Moon",
    categories: [],
    mechanics: [],
  };

  it("préremplit un formulaire que le schéma accepte", () => {
    const values = bggDetailsToFormValues(details);
    expect(values).toMatchObject({
      name: "Ticket to Ride",
      minPlayers: 2,
      maxPlayers: 5,
      durationMin: 30,
      durationMax: 60,
      complexity: 1.8,
      publisher: "Days of Wonder",
      typeIds: [],
    });
    expect(gameFormSchema.safeParse(values).success).toBe(true);
  });

  it("garde le nom choisi s'il est connu de BGG, sinon le nom principal", () => {
    expect(
      bggDetailsToFormValues(details, { name: "Les Aventuriers du Rail" }).name,
    ).toBe("Les Aventuriers du Rail");
    expect(bggDetailsToFormValues(details, { name: "N'importe quoi" }).name).toBe(
      "Ticket to Ride",
    );
  });

  it("ramène les valeurs farfelues de BGG dans les bornes", () => {
    const values = bggDetailsToFormValues({
      ...details,
      minPlayers: 0,
      maxPlayers: 0,
      minPlayTime: 0,
      maxPlayTime: 1200,
      minAge: 0,
      complexity: null,
      description: "x".repeat(20000),
    });
    expect(values).toMatchObject({
      minPlayers: 1,
      maxPlayers: 1,
      durationMin: null,
      durationMax: 600,
      minAge: null,
      complexity: null,
    });
    expect(gameFormSchema.safeParse(values).success).toBe(true);
  });

});
