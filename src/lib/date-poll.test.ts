import { describe, expect, it } from "vitest";
import { bestAnswer, tallyAnswers } from "./date-poll";

describe("bestAnswer", () => {
  it("garde le oui s'il y en a un", () => {
    expect(bestAnswer(["NO", "MAYBE", "YES"])).toBe("YES");
  });

  it("garde le si besoin à défaut", () => {
    expect(bestAnswer(["NO", "MAYBE"])).toBe("MAYBE");
  });

  it("dit non si c'est non partout", () => {
    expect(bestAnswer(["NO", "NO"])).toBe("NO");
  });
});

describe("tallyAnswers", () => {
  it("compte chaque réponse", () => {
    expect(tallyAnswers(["YES", "YES", "MAYBE"])).toEqual({
      yes: 2,
      maybe: 1,
      no: 0,
    });
  });
});
