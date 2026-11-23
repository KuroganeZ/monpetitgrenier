import { describe, expect, it } from "vitest";
import { normalizeTagName, suggestTagIds, type BggTagSource, type ExistingTag } from "./bgg-tags";

// Les tags tels que nommés dans une vraie ludothèque, et quelques-uns
// sous leur nom par défaut (« Enchères / auction »).
const tags: ExistingTag[] = [
  { id: "t-deck", name: "Deckbuilding", category: "TYPE" },
  { id: "m-deck", name: "Deckbuilding / Bagbuilding", category: "MECHANIC" },
  { id: "t-ouv", name: "Placement d'ouvriers", category: "TYPE" },
  { id: "m-ouv", name: "Pose d’ouvriers", category: "MECHANIC" },
  { id: "m-ench", name: "Enchères / auction", category: "MECHANIC" },
  { id: "m-role", name: "Rôle caché", category: "MECHANIC" },
  { id: "s-coop", name: "Coopératif", category: "STYLE" },
  { id: "s-semi", name: "Semi-coopératif", category: "STYLE" },
  { id: "s-duel", name: "Duel", category: "STYLE" },
  { id: "s-filler", name: "Filler", category: "STYLE" },
  { id: "s-expert", name: "Expert", category: "STYLE" },
  { id: "s-fam", name: "Familial", category: "STYLE" },
  { id: "t-party", name: "Party game", category: "TYPE" },
  { id: "s-party", name: "Party game", category: "STYLE" },
  { id: "th-fant", name: "Fantasy", category: "THEME" },
  { id: "th-guerre", name: "Guerre / Militaire", category: "THEME" },
  { id: "th-eco", name: "Gestion / Economie", category: "THEME" },
];

const base: BggTagSource = {
  categories: [],
  mechanics: [],
  minPlayers: 2,
  maxPlayers: 4,
  maxPlayTime: 60,
  minAge: 12,
  complexity: 2.5,
};

describe("normalizeTagName", () => {
  it("retire accents et majuscules, redresse l'apostrophe", () => {
    expect(normalizeTagName("  Pose d’Ouvriers ")).toBe("pose d'ouvriers");
  });
});

describe("suggestTagIds", () => {
  it("traduit mécaniques et catégories vers les tags existants", () => {
    const ids = suggestTagIds(
      { ...base, mechanics: ["Deck, Bag, and Pool Building", "Auction/Bidding"], categories: ["Fantasy", "Economic"] },
      tags,
    );
    expect(ids.sort()).toEqual(["m-deck", "m-ench", "t-deck", "th-eco", "th-fant"]);
  });

  it("trouve un tag malgré accents et apostrophe typographique", () => {
    expect(suggestTagIds({ ...base, mechanics: ["Worker Placement"] }, tags).sort()).toEqual(["m-ouv", "t-ouv"]);
  });

  it("ne confond pas coopératif et semi-coopératif", () => {
    expect(suggestTagIds({ ...base, mechanics: ["Cooperative Game"] }, tags)).toEqual(["s-coop"]);
    expect(suggestTagIds({ ...base, mechanics: ["Semi-Cooperative Game"] }, tags)).toEqual(["s-semi"]);
  });

  it("respecte la catégorie du tag : Party game type et style", () => {
    expect(suggestTagIds({ ...base, categories: ["Party Game"] }, tags).sort()).toEqual(["s-party", "t-party"]);
  });

  it("déduit les styles des faits du jeu", () => {
    expect(suggestTagIds({ ...base, minPlayers: 2, maxPlayers: 2 }, tags)).toEqual(["s-duel"]);
    expect(suggestTagIds({ ...base, maxPlayTime: 20 }, tags)).toEqual(["s-filler"]);
    expect(suggestTagIds({ ...base, complexity: 3.8 }, tags)).toEqual(["s-expert"]);
    expect(suggestTagIds({ ...base, complexity: 1.5, minAge: 8 }, tags)).toEqual(["s-fam"]);
  });

  it("dédoublonne et ignore ce qui ne correspond à aucun tag", () => {
    const ids = suggestTagIds(
      { ...base, categories: ["World War II", "Modern Warfare", "Dice"], mechanics: ["Dice Rolling"] },
      tags,
    );
    expect(ids).toEqual(["th-guerre"]);
  });

  it("ne propose rien sans tag correspondant dans la ludothèque", () => {
    expect(suggestTagIds({ ...base, mechanics: ["Hidden Roles"] }, [])).toEqual([]);
  });
});
