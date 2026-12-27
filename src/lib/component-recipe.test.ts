import { describe, expect, it } from "vitest";
import { canShowComponentRecipe } from "@/lib/component-recipe";

describe("catalogue de recette Club 57", () => {
  const dedicated = "postgresql://test:test@localhost:5433/test";
  it("refuses default, missing or different dedicated db", () => {
    expect(canShowComponentRecipe({})).toBe(false);
    expect(canShowComponentRecipe({ MPG_COMPONENT_RECIPE: "1" })).toBe(false);
    expect(canShowComponentRecipe({ DATABASE_URL: dedicated, E2E_DATABASE_URL: dedicated })).toBe(false);
    expect(canShowComponentRecipe({ MPG_COMPONENT_RECIPE: "1", DATABASE_URL: "production", E2E_DATABASE_URL: dedicated })).toBe(false);
    expect(canShowComponentRecipe({ MPG_COMPONENT_RECIPE: "true", DATABASE_URL: dedicated, E2E_DATABASE_URL: dedicated })).toBe(false);
  });
  it("enables only explicit opt-in with matching dedicated db", () => {
    expect(canShowComponentRecipe({ MPG_COMPONENT_RECIPE: "1", DATABASE_URL: dedicated, E2E_DATABASE_URL: dedicated })).toBe(true);
  });
});
