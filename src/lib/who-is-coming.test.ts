import { describe, expect, it } from "vitest";
import { whoIsComing } from "./who-is-coming";

describe("whoIsComing", () => {
  it("ne dit rien quand personne ne vient", () => {
    expect(whoIsComing([])).toBe("");
  });
  it("accorde le verbe", () => {
    expect(whoIsComing(["Léa"])).toBe("Léa vient");
    expect(whoIsComing(["Léa", "Max"])).toBe("Léa et Max viennent");
  });
  it("compte les autres au-delà de deux", () => {
    expect(whoIsComing(["Léa", "Max", "Noé"])).toBe(
      "Léa, Max et 1 autre viennent",
    );
    expect(whoIsComing(["Léa", "Max", "Noé", "Zoé"])).toBe(
      "Léa, Max et 2 autres viennent",
    );
  });
});
