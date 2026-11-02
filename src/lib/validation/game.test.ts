// Tests du schéma de la note posée d'un geste (Server Action setRatingAction).

import { describe, expect, it } from "vitest";
import { gameRatingSchema } from "./game";

describe("gameRatingSchema", () => {
  it("accepte une note de 1 à 5", () => {
    for (const rating of [1, 2, 3, 4, 5]) {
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

  it("rejette 0, 6 et les demi-étoiles", () => {
    for (const rating of [0, 6, 3.5]) {
      expect(gameRatingSchema.safeParse({ gameId: "g1", rating }).success).toBe(
        false,
      );
    }
  });

  it("rejette un jeu sans identifiant", () => {
    expect(gameRatingSchema.safeParse({ gameId: "", rating: 4 }).success).toBe(
      false,
    );
  });
});
