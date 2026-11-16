import { describe, expect, it } from "vitest";
import {
  addEnvie,
  buildEnvies,
  countIncomplete,
  FIXED_ENVIES,
  isEnvieActive,
  TAG_ENVIES_MAX,
} from "./envies";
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

const envie = (key: string) => FIXED_ENVIES.find((e) => e.key === key)!;

describe("addEnvie", () => {
  it("vise la collection, sans extensions, aux fiches renseignées", () => {
    const f = addEnvie(base(), envie("30min"));
    expect(f.maxDuration).toBe(30);
    expect(f.status).toBe("owned");
    expect(f.hideExtensions).toBe(true);
    expect(f.knownOnly).toBe(true);
  });

  it("garde la vue et le tri en cours", () => {
    const f = addEnvie(parseLibraryFilters({ view: "grid", sort: "nom" }), envie("a2"));
    expect(f.view).toBe("grid");
    expect(f.sort).toBe("nom");
    expect(f.players).toBe(2);
  });

  it("se cumule avec les envies déjà posées", () => {
    const f = addEnvie(addEnvie(base(), envie("a2")), envie("30min"));
    expect(f.players).toBe(2);
    expect(f.maxDuration).toBe(30);
    expect(isEnvieActive(f, envie("a2"))).toBe(true);
    expect(isEnvieActive(f, envie("30min"))).toBe(true);
    expect(isEnvieActive(f, envie("leger"))).toBe(false);
  });
});

describe("buildEnvies", () => {
  it("ne compte pas les jeux sans durée ou sans complexité", () => {
    const envies = buildEnvies(
      [
        game({ durationMin: null, durationMax: null, complexity: null }),
        game({ durationMax: 25, complexity: 1.5 }),
      ],
      [],
      base(),
    );
    const byKey = new Map(envies.map((e) => [e.key, e.count]));
    expect(byKey.get("30min")).toBe(1);
    expect(byKey.get("leger")).toBe(1);
  });

  it("une envie posée se retire, les autres s'y ajoutent", () => {
    const games = [
      game({ name: "Court à 2", durationMax: 20 }),
      game({ name: "Long à 2", durationMax: 120 }),
      game({ name: "Court à 5", minPlayers: 5, maxPlayers: 6, durationMax: 20 }),
    ];
    const envies = buildEnvies(games, [], addEnvie(base(), envie("a2")));
    const a2 = envies.find((e) => e.key === "a2")!;
    const court = envies.find((e) => e.key === "30min")!;
    // « À 2 » est posée : la toucher rend toute la ludothèque.
    expect(a2.active).toBe(true);
    expect(a2.count).toBe(2);
    expect(a2.target.players).toBeNull();
    expect(a2.target.status).toBe("all");
    expect(a2.target.hideExtensions).toBe(false);
    // « En 30 min » s'y ajouterait : un seul jeu court se joue à 2.
    expect(court.active).toBe(false);
    expect(court.count).toBe(1);
    expect(court.target.players).toBe(2);
    expect(court.target.maxDuration).toBe(30);
    // « Grande tablée » remplace « À 2 » : on ne peut pas être 2 et 6.
    const tablee = envies.find((e) => e.key === "tablee")!;
    expect(tablee.count).toBe(1);
    expect(tablee.target.players).toBe(6);
    // Personne ne joue seul ici : l'envie n'est pas proposée.
    expect(envies.some((e) => e.key === "solo")).toBe(false);
  });

  it("retirer une envie parmi deux garde l'autre et la collection", () => {
    const both = addEnvie(addEnvie(base(), envie("a2")), envie("30min"));
    const a2 = buildEnvies([game({ durationMax: 20 })], [], both).find((e) => e.key === "a2")!;
    expect(a2.target.players).toBeNull();
    expect(a2.target.maxDuration).toBe(30);
    expect(a2.target.status).toBe("owned");
  });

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

describe("countIncomplete", () => {
  it("compte les jeux de base de la collection sans durée ou sans complexité", () => {
    expect(
      countIncomplete([
        game(),
        game({ complexity: null }),
        game({ durationMin: null, durationMax: null }),
        game({ complexity: null, wishlist: true }),
        game({ complexity: null, parentGame: { id: "p" } }),
      ]),
    ).toBe(2);
  });
});
