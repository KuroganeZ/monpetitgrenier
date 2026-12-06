import { describe, expect, it } from "vitest";
import { hasMaterial, NO_MATERIAL, prepParts, sortForPrep } from "./night-prep";

describe("prepParts", () => {
  it("nomme ce qu'on peut réviser", () => {
    expect(prepParts({ hasGuide: true, videoCount: 1, rulebookCount: 2 })).toEqual([
      "guide des règles",
      "vidéo",
      "livret",
    ]);
    expect(prepParts({ ...NO_MATERIAL, videoCount: 3 })).toEqual(["3 vidéos"]);
  });

  it("ne trouve rien pour un jeu sans guide, vidéo ni livret", () => {
    expect(prepParts(NO_MATERIAL)).toEqual([]);
    expect(hasMaterial(NO_MATERIAL)).toBe(false);
    expect(hasMaterial({ ...NO_MATERIAL, rulebookCount: 1 })).toBe(true);
    expect(prepParts({ ...NO_MATERIAL, hasGuide: true })).toEqual(["guide des règles"]);
  });
});

describe("sortForPrep", () => {
  it("met les plus votés d'abord, puis par nom", () => {
    const sorted = sortForPrep([
      { name: "Zombicide", voteCount: 1 },
      { name: "Azul", voteCount: 1 },
      { name: "Root", voteCount: 3 },
    ]);
    expect(sorted.map((g) => g.name)).toEqual(["Root", "Azul", "Zombicide"]);
  });
});
