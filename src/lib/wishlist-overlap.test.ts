import { describe, expect, it } from "vitest";
import { findOverlap, overlapTitle, type OverlapGame } from "./wishlist-overlap";

const ouvriers = { id: "m1", name: "Pose d'ouvriers", category: "MECHANIC" };
const encheres = { id: "m2", name: "Enchères", category: "MECHANIC" };
const cartes = { id: "t1", name: "Jeu de cartes", category: "TYPE" };
const sf = { id: "th1", name: "SF", category: "THEME" };

let n = 0;
function game(overrides: Partial<OverlapGame> = {}): OverlapGame {
  n++;
  return {
    id: `g${n}`,
    name: `Jeu ${n}`,
    minPlayers: 2,
    maxPlayers: 4,
    types: [],
    rating: null,
    ...overrides,
  };
}

describe("findOverlap", () => {
  it("trouve les jeux possédés de la même mécanique, les mieux notés d'abord", () => {
    const overlap = findOverlap(game({ types: [ouvriers, sf] }), [
      game({ name: "Agricola", types: [ouvriers], rating: 6 }),
      game({ name: "Caverna", types: [ouvriers, encheres], rating: 9 }),
      game({ name: "Azul", types: [cartes] }),
    ]);
    expect(overlap?.tag).toBe("Pose d'ouvriers");
    expect(overlap?.games.map((g) => g.name)).toEqual(["Caverna", "Agricola"]);
    expect(overlapTitle(overlap!)).toBe(
      "Tu as déjà 2 jeux « Pose d'ouvriers » qui se jouent au même nombre",
    );
  });

  it("ignore les jeux qui ne se jouent pas au même nombre", () => {
    expect(
      findOverlap(game({ minPlayers: 1, maxPlayers: 2, types: [ouvriers] }), [
        game({ minPlayers: 3, maxPlayers: 6, types: [ouvriers] }),
        game({ minPlayers: 4, maxPlayers: 8, types: [ouvriers] }),
      ]),
    ).toBeNull();
  });

  it("se tait pour un seul jeu proche, et pour un thème commun", () => {
    expect(findOverlap(game({ types: [ouvriers] }), [game({ types: [ouvriers] })])).toBeNull();
    expect(
      findOverlap(game({ types: [sf] }), [game({ types: [sf] }), game({ types: [sf] })]),
    ).toBeNull();
  });

  it("retient la mécanique la plus présente", () => {
    const overlap = findOverlap(game({ types: [ouvriers, encheres] }), [
      game({ types: [ouvriers] }),
      game({ types: [ouvriers] }),
      game({ types: [encheres] }),
      game({ types: [encheres] }),
      game({ types: [encheres] }),
    ]);
    expect(overlap?.tag).toBe("Enchères");
    expect(overlap?.games).toHaveLength(3);
  });

  it("se rabat sur le type de jeu faute de mécanique commune", () => {
    const overlap = findOverlap(game({ types: [ouvriers, cartes] }), [
      game({ types: [cartes] }),
      game({ types: [cartes] }),
    ]);
    expect(overlap?.tag).toBe("Jeu de cartes");
  });
});
