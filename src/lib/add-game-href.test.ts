import { describe, expect, it } from "vitest";
import { addGameHref } from "./add-game-href";

describe("addGameHref", () => {
  it("laisse le chemin nu sans paramètre", () => {
    expect(addGameHref("/library/new")).toBe("/library/new");
    expect(addGameHref("/library/new", { extensionOf: null })).toBe(
      "/library/new",
    );
  });

  it("propage extension et nom choisi", () => {
    expect(
      addGameHref("/library/new/bgg/13", {
        name: "Les Colons de Catane",
        extensionOf: "abc",
      }),
    ).toBe(
      "/library/new/bgg/13?name=Les+Colons+de+Catane&extensionOf=abc",
    );
  });
});
