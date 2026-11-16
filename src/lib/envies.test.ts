import { describe, expect, it } from "vitest";
import { buildEnvies, envieFilters, FIXED_ENVIES, TAG_ENVIES_MAX } from "./envies";
import {
  parseLibraryFilters,
  type FilterableGame,
} from "./library-filters";

function game(overrides: Partial<FilterableGame> = {}): FilterableGame {
  return {
    name: "Jeu",
    wishlist: false,
    minPlayers: 2,
    maxPlayers: 4,
    durationMin: 45,
    durationMax: 60,
    complexity: 2.5,
    personalNote: null,
    types: [],
    parentGame: null,
    ...overrides,
  };
}

const base = () => parseLibraryFilters({});
const keys = (games: FilterableGame[], tags = [] as Parameters<typeof buildEnvies>[1]) =>
  buildEnvies(games, tags, base()).map((e) => e.key);

describe("envieFilters", () => {
  it("vise la collection, sans les extensions", () => {
    const f = envieFilters(base(), FIXED_ENVIES[0]);
    expect(f.maxDuration).toBe(30);
    expect(f.status).toBe("owned");
    expect(f.hideExtensions).toBe(true);
  });

  it("garde la vue et le tri en cours", () => {
    const f = envieFilters(
      parseLibraryFilters({ view: "grid", sort: "nom" }),
      FIXED_ENVIES[1],
    );
    expect(f.view).toBe("grid");
    expect(f.sort).toBe("nom");
    expect(f.players).toBe(2);
  });
});

describe("buildEnvies", () => {
  it("ne propose que les envies qui mènent à un jeu", () => {
    // 2 à 4 joueurs, 60 min, complexité 2,5, pas de note.
    expect(keys([game()])).toEqual(["a2"]);
  });

  it("compte les jeux derrière chaque envie", () => {
    const envies = buildEnvies(
      [
        game({ durationMax: 20, complexity: 1.2 }),
        game({ durationMax: 30, complexity: 3.5 }),
        game({ durationMax: 90, complexity: 3.2 }),
      ],
      [],
      base(),
    );
    const byKey = new Map(envies.map((e) => [e.key, e.count]));
    expect(byKey.get("30min")).toBe(2);
    expect(byKey.get("reflechir")).toBe(2);
    expect(byKey.get("leger")).toBe(1);
  });

  it("ignore la wishlist et les extensions", () => {
    expect(
      keys([
        game({ wishlist: true, durationMax: 20 }),
        game({ parentGame: { id: "p" }, durationMax: 20 }),
      ]),
    ).toEqual([]);
  });

  it("ajoute les mécaniques et styles les plus présents, pas les thèmes", () => {
    const zone = { id: "zone", name: "Contrôle de zone", emoji: null, category: "MECHANIC" as const };
    const coop = { id: "coop", name: "Coopératif", emoji: "🤝", category: "STYLE" as const };
    const sf = { id: "sf", name: "SF", emoji: null, category: "THEME" as const };
    const seul = { id: "seul", name: "Enchères", emoji: null, category: "MECHANIC" as const };
    const envies = buildEnvies(
      [
        game({ types: [{ id: "zone" }, { id: "sf" }] }),
        game({ types: [{ id: "zone" }, { id: "coop" }, { id: "sf" }] }),
        game({ types: [{ id: "zone" }, { id: "coop" }, { id: "seul" }] }),
      ],
      [coop, sf, seul, zone],
      base(),
    ).filter((e) => e.key.startsWith("tag-"));
    // Les plus présents d'abord ; un tag porté par un seul jeu est écarté.
    expect(envies.map((e) => e.label)).toEqual(["Contrôle de zone", "Coopératif"]);
    expect(envies[0].target.typeIds).toEqual(["zone"]);
  });

  it("limite le nombre de tags proposés", () => {
    const tags = Array.from({ length: TAG_ENVIES_MAX + 3 }, (_, i) => ({
      id: `t${i}`,
      name: `Tag ${i}`,
      emoji: null,
      category: "MECHANIC" as const,
    }));
    const types = tags.map((t) => ({ id: t.id }));
    const envies = buildEnvies([game({ types }), game({ types })], tags, base());
    expect(envies.filter((e) => e.key.startsWith("tag-"))).toHaveLength(TAG_ENVIES_MAX);
  });
});
