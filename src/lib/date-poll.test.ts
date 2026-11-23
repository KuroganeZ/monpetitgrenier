import { describe, expect, it } from "vitest";
import { bestAnswer, bestDateOptionId, tallyAnswers } from "./date-poll";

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

describe("bestDateOptionId", () => {
  it("préfère la date qui a le plus de oui", () => {
    expect(
      bestDateOptionId([
        { id: "a", answers: ["YES", "MAYBE", "MAYBE"] },
        { id: "b", answers: ["YES", "YES"] },
      ]),
    ).toBe("b");
  });

  it("départage par les si besoin", () => {
    expect(
      bestDateOptionId([
        { id: "a", answers: ["YES"] },
        { id: "b", answers: ["YES", "MAYBE"] },
      ]),
    ).toBe("b");
  });

  it("à égalité, garde la plus proche", () => {
    expect(
      bestDateOptionId([
        { id: "a", answers: ["YES"] },
        { id: "b", answers: ["YES"] },
      ]),
    ).toBe("a");
  });

  it("ne met rien en avant sans réponse positive", () => {
    expect(
      bestDateOptionId([
        { id: "a", answers: [] },
        { id: "b", answers: ["NO"] },
      ]),
    ).toBeNull();
  });
});
