import { describe, expect, it } from "vitest";
import { countGames, describeBulkResult, plural } from "./bulk";
import {
  gameIdsSchema,
  storageLocationSchema,
  typeIdSchema,
} from "./validation/bulk";

describe("countGames", () => {
  it("accorde le pluriel", () => {
    expect(countGames(1)).toBe("1 jeu");
    expect(countGames(3)).toBe("3 jeux");
  });
});

describe("describeBulkResult", () => {
  const done = (n: number) =>
    `${countGames(n)} ${plural(n, "marqué")} ${plural(n, "déjà joué")}`;
  const skipped = (n: number) =>
    `${countGames(n)} ${plural(n, "laissé")} de côté (en wishlist)`;

  it("dit ce qui a été fait", () => {
    expect(describeBulkResult({ updated: 12, skipped: 0 }, done, skipped)).toBe(
      "12 jeux marqués déjà joués",
    );
  });

  it("ajoute ce qui a été laissé de côté, accordé", () => {
    expect(describeBulkResult({ updated: 1, skipped: 2 }, done, skipped)).toBe(
      "1 jeu marqué déjà joué · 2 jeux laissés de côté (en wishlist)",
    );
  });

  it("le dit quand rien n'a changé", () => {
    expect(describeBulkResult({ updated: 0, skipped: 1 }, done, skipped)).toBe(
      "Rien n'a changé · 1 jeu laissé de côté (en wishlist)",
    );
  });
});

describe("gameIdsSchema", () => {
  it("retire les doublons", () => {
    expect(gameIdsSchema.parse(["a", "b", "a"])).toEqual(["a", "b"]);
  });

  it("refuse une sélection vide", () => {
    expect(gameIdsSchema.safeParse([]).success).toBe(false);
  });

  it("refuse plus de 500 jeux", () => {
    const ids = Array.from({ length: 501 }, (_, i) => `g${i}`);
    expect(gameIdsSchema.safeParse(ids).success).toBe(false);
  });
});

describe("storageLocationSchema", () => {
  it("garde un rangement, sans espaces autour", () => {
    expect(storageLocationSchema.parse("  Étagère salon ")).toBe(
      "Étagère salon",
    );
  });

  it("vide = retirer le rangement", () => {
    expect(storageLocationSchema.parse("   ")).toBeNull();
  });

  it("refuse plus de 120 caractères", () => {
    expect(storageLocationSchema.safeParse("x".repeat(121)).success).toBe(
      false,
    );
  });
});

describe("typeIdSchema", () => {
  it("demande un tag", () => {
    expect(typeIdSchema.safeParse("").success).toBe(false);
    expect(typeIdSchema.parse("tag-coop")).toBe("tag-coop");
  });
});
