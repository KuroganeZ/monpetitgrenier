import { describe, expect, it } from "vitest";
import { formatRating, isFavorite, ratingTier, ratingToStars } from "./rating";

describe("note personnelle sur 10", () => {
  it("affiche les valeurs stockées sans les multiplier ou les diviser", () => {
    expect(ratingToStars(9)).toBe(4.5);
    expect(formatRating(9)).toBe("9/10");
    expect(formatRating(8)).toBe("8/10");
    expect(formatRating(1)).toBe("1/10");
    expect(formatRating(10)).toBe("10/10");
    expect(ratingToStars(8)).toBe(4);
    for (let score = 1; score <= 10; score++) {
      expect(ratingToStars(score) * 2).toBe(score);
    }
  });

  it("conserve les paliers historiques sur les notes entières", () => {
    expect(ratingTier(10)).toBe(5);
    expect(ratingTier(9)).toBe(4);
    expect(ratingTier(8)).toBe(4);
    expect(ratingTier(3)).toBe(1);
    expect(ratingTier(1)).toBe(1);
  });

  it("le coup de cœur, c'est 10/10", () => {
    expect(isFavorite(10)).toBe(true);
    expect(isFavorite(9)).toBe(false);
    expect(isFavorite(null)).toBe(false);
  });
});
