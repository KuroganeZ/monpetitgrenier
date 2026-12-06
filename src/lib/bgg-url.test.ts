import { describe, expect, it } from "vitest";
import { bggGameUrl } from "./bgg-url";

describe("bggGameUrl", () => {
  it("pointe vers la fiche du jeu", () => {
    expect(bggGameUrl(237182)).toBe("https://boardgamegeek.com/boardgame/237182");
  });
});
