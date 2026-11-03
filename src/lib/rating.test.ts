import { describe, expect, it } from "vitest";
import { formatStars, isFavorite, ratingTier, ratingToStars } from "./rating";

describe("note en demi-étoiles", () => {
  it("convertit et affiche à la française", () => {
    expect(ratingToStars(9)).toBe(4.5);
    expect(formatStars(9)).toBe("4,5");
    expect(formatStars(8)).toBe("4");
    expect(formatStars(1)).toBe("0,5");
  });

  it("range les demi-étoiles dans le palier du dessous", () => {
    expect(ratingTier(10)).toBe(5);
    expect(ratingTier(9)).toBe(4);
    expect(ratingTier(8)).toBe(4);
    expect(ratingTier(3)).toBe(1);
    expect(ratingTier(1)).toBe(1);
  });

  it("le coup de cœur, c'est 5 étoiles pleines", () => {
    expect(isFavorite(10)).toBe(true);
    expect(isFavorite(9)).toBe(false);
    expect(isFavorite(null)).toBe(false);
  });
});
