import { describe, expect, it } from "vitest";
import { formatRating, isFavorite, ratingTier, ratingToStars, isValidRating, parseRating, RATING_VALUES } from "./rating";

describe("note personnelle sur 10", () => {
  it("affiche les valeurs stockées sans les multiplier ou les diviser", () => {
    expect(ratingToStars(9)).toBe(4.5);
    expect(formatRating(9)).toBe("9/10");
    expect(formatRating(8)).toBe("8/10");
    expect(formatRating(1)).toBe("1/10");
    expect(formatRating(10)).toBe("10/10");
    expect(formatRating(8.5)).toBe("8,5/10");
    expect(ratingToStars(8.5)).toBe(4.25);
    expect(ratingToStars(8)).toBe(4);
    for (const score of RATING_VALUES) {
      expect(ratingToStars(score) * 2).toBe(score);
    }
  });

  it("accepte exclusivement les valeurs de 1 à 10 par pas de 0,5", () => {
    expect(RATING_VALUES).toHaveLength(19);
    for (const n of RATING_VALUES) expect(isValidRating(n)).toBe(true);
    for (const n of [0, 0.5, 1.25, 8.3, 10.5, NaN, Infinity]) expect(isValidRating(n)).toBe(false);
  });

  it("parse la virgule, le point, les entiers sans approximation", () => {
    expect(parseRating("8,5")).toBe(8.5);
    expect(parseRating("8.5")).toBe(8.5);
    expect(parseRating("8,50")).toBe(8.5);
    expect(parseRating(" 8 ")).toBe(8);
    expect(parseRating("10.0")).toBe(10);
    for (const value of ["", "8,", "0,5", "10,5", "8,4", "8.5001", "1e1", "08", "foo"]) expect(parseRating(value)).toBeNull();
  });

  it("conserve les paliers historiques sur les notes entières", () => {
    expect(ratingTier(10)).toBe(5);
    expect(ratingTier(9)).toBe(4);
    expect(ratingTier(9.5)).toBe(4);
    expect(ratingTier(7.5)).toBe(3);
    expect(ratingTier(5.5)).toBe(2);
    expect(ratingTier(3.5)).toBe(1);
    expect(ratingTier(8)).toBe(4);
    expect(ratingTier(3)).toBe(1);
    expect(ratingTier(1)).toBe(1);
  });

  it("le coup de cœur, c'est 10/10", () => {
    expect(isFavorite(10)).toBe(true);
    expect(isFavorite(9)).toBe(false);
    expect(isFavorite(9.5)).toBe(false);
    expect(isFavorite(null)).toBe(false);
  });
});
