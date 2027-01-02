// Tests unitaires pour les filtres de la bibliothèque.
//
// Trois fonctions pures testées :
//   1. parseLibraryFilters : searchParams → LibraryFilterValues (défauts,
//      nombres invalides, listes, booléens, vue)
//   2. applyLibraryFilters : filtrage AND sur une liste de jeux
//   3. hasActiveFilters : au moins un filtre actif
//   4. toFilterFacets + withoutPanelFilters : le compte du panneau
//   5. libraryHref + describeActiveFilters : l'état vide « Aucun jeu »
//
// On construit des GameWithNote minimaux via un builder : seuls les champs
// lus par les filtres importent, le reste a des valeurs neutres.

import { describe, expect, it } from "vitest";
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_SORT,
  describeActiveFilters,
  hasActiveFilters,
  libraryHref,
  parseLibraryFilters,
  parseGuestLibraryFilters,
  sortLibraryGames,
  toFilterFacets,
  withoutPanelFilters,
  type LibraryFilterValues,
  type PlayStatsByGame,
} from "./library-filters";
import type { GameWithNote } from "@/server/games";

// ─── Builders ───────────────────────────────────────────────────────────────

function makeTag(id: string, name = id): GameWithNote["types"][number] {
  return {
    id,
    name,
    category: "TYPE",
    emoji: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function makeGame(overrides: Partial<GameWithNote> = {}): GameWithNote {
  const base = {
    id: "g_" + Math.random().toString(36).slice(2, 8),
    name: "Game",
    slug: "game",
    source: "MANUAL",
    bggId: null,
    minPlayers: 2,
    maxPlayers: 4,
    durationMin: 30,
    durationMax: 60,
    complexity: 2.5,
    minAge: null,
    description: null,
    imageUrl: null,
    publisher: null,
    designer: null,
    playedBefore: false,
    bggRating: null,
    parentGameId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    personalNote: null,
    types: [],
    parentGame: null,
    extensions: [],
  };
  return { ...base, ...overrides } as GameWithNote;
}

function defaults(): LibraryFilterValues {
  return parseLibraryFilters({});
}

// ─── parseLibraryFilters ─────────────────────────────────────────────────────

describe("parseLibraryFilters", () => {
  it("retourne les valeurs par défaut pour des searchParams vides", () => {
    expect(parseLibraryFilters({})).toEqual({
      q: "",
      players: null,
      maxDuration: null,
      maxComplexity: null,
      minComplexity: null,
      minRating: null,
      typeIds: [],
      knownOnly: false,
      incomplete: false,
      hideExtensions: false,
      view: "grid",
      sort: "note",
      reverse: false,
    });
  });

  it("lit l'ordre inversé, et ne le note dans l'adresse que s'il l'est", () => {
    const f = parseLibraryFilters({ sort: "duree", ordre: "inverse" });
    expect(f.reverse).toBe(true);
    expect(libraryHref(f)).toBe("/?sort=duree&ordre=inverse");
    expect(libraryHref({ ...f, reverse: false })).toBe("/?sort=duree");
  });

  it("ouvre sur « Mes préférés » et retombe dessus si le tri est inconnu", () => {
    expect(DEFAULT_LIBRARY_SORT).toBe("note");
    expect(parseLibraryFilters({ sort: "nimporte" }).sort).toBe("note");
    expect(parseLibraryFilters({ sort: "nom" }).sort).toBe("nom");
  });

  it("lit les nombres valides et ignore les invalides", () => {
    expect(parseLibraryFilters({ players: "4" }).players).toBe(4);
    expect(parseLibraryFilters({ players: "abc" }).players).toBeNull();
    expect(parseLibraryFilters({ players: "" }).players).toBeNull();
  });

  it("conserve l'échelle des anciens liens et écrit les nouveaux sur 10", () => {
    expect(parseLibraryFilters({ minRating: "4" }).minRating).toBe(8);
    expect(parseLibraryFilters({ minScore: "4", minRating: "5" }).minRating).toBe(4);
    expect(parseLibraryFilters({ minScore: "9" }).minRating).toBe(9);
    expect(parseLibraryFilters({ minScore: "8.5" }).minRating).toBe(8.5);
    expect(parseLibraryFilters({ minScore: "8,5" }).minRating).toBe(8.5);
    expect(libraryHref(parseLibraryFilters({ minScore: "8,5" }))).toBe("/?minScore=8.5");
    expect(libraryHref(parseLibraryFilters({ minRating: "4" }))).toBe("/?minScore=8");
    for (const value of ["0", "0.5", "11", "10.5", "2.25", "8,", "abc"]) {
      expect(parseLibraryFilters({ minScore: value }).minRating).toBeNull();
    }
    expect(parseLibraryFilters({ minRating: "6" }).minRating).toBeNull();
  });

  it("découpe les tags par virgule, trim et ignore les vides", () => {
    expect(parseLibraryFilters({ tags: "a, b ,,c" }).typeIds).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(parseLibraryFilters({ tags: "" }).typeIds).toEqual([]);
  });

  it("interprète hideExt comme un booléen (1/true)", () => {
    expect(parseLibraryFilters({ hideExt: "1" }).hideExtensions).toBe(true);
    expect(parseLibraryFilters({ hideExt: "true" }).hideExtensions).toBe(true);
    expect(parseLibraryFilters({ hideExt: "0" }).hideExtensions).toBe(false);
    expect(parseLibraryFilters({ hideExt: "yes" }).hideExtensions).toBe(false);
  });

  it("ouvre sur la grille, le tableau n'est qu'explicite", () => {
    expect(parseLibraryFilters({}).view).toBe("grid");
    expect(parseLibraryFilters({ view: "grid" }).view).toBe("grid");
    expect(parseLibraryFilters({ view: "table" }).view).toBe("table");
    expect(parseLibraryFilters({ view: "autre" }).view).toBe("grid");
    expect(libraryHref(parseLibraryFilters({}))).toBe("/");
    expect(libraryHref(parseLibraryFilters({ view: "grid" }))).toBe("/");
    expect(libraryHref(parseLibraryFilters({ view: "table" }))).toBe(
      "/?view=table",
    );
  });

  it("ignore les paramètres fournis sous forme de tableau", () => {
    expect(parseLibraryFilters({ q: ["a", "b"] }).q).toBe("");
    expect(parseLibraryFilters({ players: ["4"] }).players).toBeNull();
  });
});

// ─── applyLibraryFilters ─────────────────────────────────────────────────────

describe("applyLibraryFilters", () => {
  it("sans filtre actif, retourne tous les jeux", () => {
    const games = [makeGame(), makeGame()];
    expect(applyLibraryFilters(games, defaults())).toHaveLength(2);
  });

  it("recherche texte insensible à la casse sur plusieurs champs", () => {
    const games = [
      makeGame({ name: "Catan" }),
      makeGame({ name: "Autre", publisher: "Days of Wonder" }),
      makeGame({ name: "Encore", designer: "Reiner Knizia" }),
    ];
    expect(
      applyLibraryFilters(games, { ...defaults(), q: "cat" }),
    ).toHaveLength(1);
    expect(
      applyLibraryFilters(games, { ...defaults(), q: "days" }),
    ).toHaveLength(1);
    expect(
      applyLibraryFilters(games, { ...defaults(), q: "KNIZIA" }),
    ).toHaveLength(1);
  });

  it("filtre par nombre de joueurs (intervalle min..max)", () => {
    const games = [
      makeGame({ minPlayers: 2, maxPlayers: 4 }),
      makeGame({ minPlayers: 3, maxPlayers: 6 }),
    ];
    expect(
      applyLibraryFilters(games, { ...defaults(), players: 2 }),
    ).toHaveLength(1);
    expect(
      applyLibraryFilters(games, { ...defaults(), players: 4 }),
    ).toHaveLength(2);
    expect(
      applyLibraryFilters(games, { ...defaults(), players: 7 }),
    ).toHaveLength(0);
  });

  it("filtre par durée max (durationMax sinon durationMin, null = gardé)", () => {
    const games = [
      makeGame({ durationMin: 20, durationMax: 30 }),
      makeGame({ durationMin: 60, durationMax: 90 }),
      makeGame({ durationMin: null, durationMax: null }),
    ];
    const res = applyLibraryFilters(games, { ...defaults(), maxDuration: 45 });
    expect(res).toHaveLength(2); // le court + celui sans durée
  });

  it("filtre par complexité max (null = gardé)", () => {
    const games = [
      makeGame({ complexity: 1.5 }),
      makeGame({ complexity: 3.8 }),
      makeGame({ complexity: null }),
    ];
    const res = applyLibraryFilters(games, {
      ...defaults(),
      maxComplexity: 2.5,
    });
    expect(res).toHaveLength(2);
  });

  it("filtre par complexité min, et écarte les jeux sans complexité", () => {
    const games = [
      makeGame({ name: "Léger", complexity: 1.5 }),
      makeGame({ name: "Costaud", complexity: 3.4 }),
      makeGame({ name: "Inconnu", complexity: null }),
    ];
    const res = applyLibraryFilters(games, { ...defaults(), minComplexity: 3 });
    expect(res.map((g) => g.name)).toEqual(["Costaud"]);
  });

  it("avec knownOnly, écarte les jeux sans durée ou sans complexité", () => {
    const games = [
      makeGame({ name: "Court", durationMin: 20, durationMax: 30, complexity: 1.5 }),
      makeGame({ name: "Sans durée", durationMin: null, durationMax: null, complexity: 1.5 }),
      makeGame({ name: "Sans complexité", durationMax: 30, complexity: null }),
    ];
    const names = (f: Partial<LibraryFilterValues>) =>
      applyLibraryFilters(games, { ...defaults(), ...f }).map((g) => g.name);
    // Sans knownOnly : pas d'info, pas d'exclusion.
    expect(names({ maxDuration: 30 })).toHaveLength(3);
    expect(names({ maxDuration: 30, knownOnly: true })).toEqual(["Court", "Sans complexité"]);
    expect(names({ maxComplexity: 2, knownOnly: true })).toEqual(["Court", "Sans durée"]);
    // Seul, knownOnly ne filtre rien.
    expect(names({ knownOnly: true })).toHaveLength(3);
  });

  it("ne garde que les fiches à compléter", () => {
    const games = [
      makeGame({ name: "Complet" }),
      makeGame({ name: "Sans durée", durationMin: null, durationMax: null }),
      makeGame({ name: "Sans complexité", complexity: null }),
    ];
    const res = applyLibraryFilters(games, { ...defaults(), incomplete: true });
    expect(res.map((g) => g.name)).toEqual(["Sans durée", "Sans complexité"]);
  });

  it("filtre par tags en AND (tous requis)", () => {
    const games = [
      makeGame({ types: [makeTag("t1"), makeTag("t2")] }),
      makeGame({ types: [makeTag("t1")] }),
    ];
    expect(
      applyLibraryFilters(games, { ...defaults(), typeIds: ["t1"] }),
    ).toHaveLength(2);
    expect(
      applyLibraryFilters(games, { ...defaults(), typeIds: ["t1", "t2"] }),
    ).toHaveLength(1);
  });

  it("masque les extensions quand hideExtensions est actif", () => {
    const games = [
      makeGame({ parentGame: null }),
      makeGame({ parentGame: { id: "p1", name: "Base" } }),
    ];
    expect(
      applyLibraryFilters(games, { ...defaults(), hideExtensions: true }),
    ).toHaveLength(1);
  });

  it("combine plusieurs filtres en AND", () => {
    const games = [
      makeGame({ name: "Cible", minPlayers: 2, maxPlayers: 4, complexity: 2 }),
      makeGame({
        name: "Cible lourde",
        minPlayers: 2,
        maxPlayers: 4,
        complexity: 4,
      }),
      makeGame({ name: "Autre", minPlayers: 2, maxPlayers: 4, complexity: 2 }),
    ];
    const res = applyLibraryFilters(games, {
      ...defaults(),
      q: "cible",
      players: 3,
      maxComplexity: 2.5,
    });
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("Cible");
  });
});

// ─── hasActiveFilters ────────────────────────────────────────────────────────

describe("hasActiveFilters", () => {
  it("retourne false quand aucun filtre n'est actif", () => {
    expect(hasActiveFilters(defaults())).toBe(false);
  });

  it("retourne true dès qu'un filtre est actif", () => {
    expect(hasActiveFilters({ ...defaults(), q: "x" })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), players: 4 })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), maxDuration: 60 })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), maxComplexity: 3 })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), minComplexity: 3 })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), minRating: 4 })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), typeIds: ["t1"] })).toBe(true);
    expect(hasActiveFilters({ ...defaults(), hideExtensions: true })).toBe(
      true,
    );
  });

  it("ignore la vue, le tri et le statut (pas des filtres)", () => {
    expect(hasActiveFilters({ ...defaults(), view: "table" })).toBe(false);
    expect(hasActiveFilters({ ...defaults(), sort: "dormance" })).toBe(false);
  });
});

// ─── minRating ───────────────────────────────────────────────────────────────

describe("applyLibraryFilters — note perso", () => {
  const noted = (rating: number | null, name: string) =>
    makeGame({
      name,
      personalNote:
        rating == null ? null : ({ rating } as GameWithNote["personalNote"]),
    });

  it("garde les jeux dont la note est ≥ au seuil exact sur 10", () => {
    // Le seuil distingue 7, 8 et 9, sans arrondis.
    const games = [
      noted(10, "cinq"),
      noted(9, "neuf"),
      noted(8.5, "huit et demi"),
      noted(8, "quatre"),
      noted(7, "trois et demi"),
      noted(4, "deux"),
    ];
    const out = applyLibraryFilters(games, { ...defaults(), minRating: 8 });
    expect(out.map((g) => g.name)).toEqual(["cinq", "neuf", "huit et demi", "quatre"]);
    expect(applyLibraryFilters(games, { ...defaults(), minRating: 9 }).map((g) => g.name)).toEqual(["cinq", "neuf"]);
    expect(applyLibraryFilters(games, { ...defaults(), minRating: 8.5 }).map((g) => g.name)).toEqual(["cinq", "neuf", "huit et demi"]);
  });

  it("exclut les jeux non notés (absence = pas de note, pas 0)", () => {
    const games = [noted(5, "noté"), noted(null, "pas noté")];
    const out = applyLibraryFilters(games, { ...defaults(), minRating: 1 });
    expect(out.map((g) => g.name)).toEqual(["noté"]);
  });
});

// ─── sortLibraryGames ────────────────────────────────────────────────────────

describe("sortLibraryGames", () => {
  const d = (iso: string) => new Date(iso);
  const a = makeGame({ id: "a", name: "Alpha" });
  const b = makeGame({ id: "b", name: "Bravo" });
  const c = makeGame({ id: "c", name: "Charlie" });

  const stats: PlayStatsByGame = new Map([
    ["a", { playCount: 5, lastPlayedAt: d("2026-06-01") }],
    ["b", { playCount: 1, lastPlayedAt: d("2026-01-15") }],
    // "c" absent = jamais joué
  ]);

  it("trie par colonne : durée et complexité croissantes, inconnues à la fin", () => {
    const short = makeGame({
      id: "s",
      name: "S",
      durationMax: 20,
      complexity: 3,
    });
    const long = makeGame({
      id: "l",
      name: "L",
      durationMax: 90,
      complexity: 1.5,
    });
    const unknown = makeGame({
      id: "u",
      name: "U",
      durationMax: null,
      durationMin: null,
      complexity: null,
    });
    expect(
      sortLibraryGames([unknown, long, short], "duree", stats).map((g) => g.id),
    ).toEqual(["s", "l", "u"]);
    expect(
      sortLibraryGames([unknown, short, long], "complexite", stats).map(
        (g) => g.id,
      ),
    ).toEqual(["l", "s", "u"]);
  });

  it("range par lieu de rangement, les jeux sans rangement à la fin", () => {
    const salon = makeGame({ id: "s", name: "S", storageLocation: "Salon" });
    const cave = makeGame({ id: "c", name: "C", storageLocation: "Cave" });
    const nulle = makeGame({ id: "n", name: "N", storageLocation: null });
    expect(
      sortLibraryGames([nulle, salon, cave], "rangement", stats).map(
        (g) => g.id,
      ),
    ).toEqual(["c", "s", "n"]);
  });

  it("laisse l'ordre intact pour le tri par nom", () => {
    const games = [c, a, b];
    expect(sortLibraryGames(games, "nom", stats)).toBe(games);
  });

  it("dormance : jamais sortis d'abord, puis du plus ancien", () => {
    const out = sortLibraryGames([a, b, c], "dormance", stats);
    expect(out.map((g) => g.id)).toEqual(["c", "b", "a"]);
  });

  it("dormance : « déjà joué sans date » entre les jamais sortis et les datés", () => {
    const old = makeGame({ id: "o", name: "Old", playedBefore: true });
    const out = sortLibraryGames([a, old, b, c], "dormance", stats);
    expect(out.map((g) => g.id)).toEqual(["c", "o", "b", "a"]);
  });

  it("bgg : les mieux notés sur BGG d'abord, sans note en dernier", () => {
    const out = sortLibraryGames(
      [
        makeGame({ id: "x", name: "X", bggRating: null }),
        makeGame({ id: "y", name: "Y", bggRating: 6.4 }),
        makeGame({ id: "z", name: "Z", bggRating: 8.1 }),
      ],
      "bgg",
      new Map(),
    );
    expect(out.map((g) => g.id)).toEqual(["z", "y", "x"]);
  });

  it("parties : les plus joués d'abord, jamais joués en dernier", () => {
    const out = sortLibraryGames([b, c, a], "parties", stats);
    expect(out.map((g) => g.id)).toEqual(["a", "b", "c"]);
  });

  it("note : les mieux notés d'abord, non notés en dernier", () => {
    const n = (id: string, name: string, rating: number | null) =>
      makeGame({
        id,
        name,
        personalNote:
          rating == null ? null : ({ rating } as GameWithNote["personalNote"]),
      });
    const out = sortLibraryGames(
      [n("x", "X", null), n("y", "Y", 3), n("z", "Z", 5), n("half", "Demi", 4.5)],
      "note",
      new Map(),
    );
    expect(out.map((g) => g.id)).toEqual(["z", "half", "y", "x"]);
  });

  it("note : à note égale, le plus joué d'abord ; non notés par nom", () => {
    const n = (id: string, rating: number | null) =>
      makeGame({
        id,
        name: id,
        personalNote:
          rating == null ? null : ({ rating } as GameWithNote["personalNote"]),
      });
    const plays: PlayStatsByGame = new Map([
      ["Brass", { playCount: 9, lastPlayedAt: d("2026-06-01") }],
      ["Azul", { playCount: 2, lastPlayedAt: d("2026-06-01") }],
      ["Zombicide", { playCount: 30, lastPlayedAt: d("2026-06-01") }],
    ]);
    const out = sortLibraryGames(
      [
        n("Zombicide", null),
        n("Azul", 5),
        n("Citadelles", 5),
        n("Brass", 5),
        n("Dixit", null),
      ],
      "note",
      plays,
    );
    // 10/10 : Brass (9 parties), Azul (2), Citadelles (0). Puis les non
    // notés par nom, même si Zombicide est très joué.
    expect(out.map((g) => g.id)).toEqual([
      "Brass",
      "Azul",
      "Citadelles",
      "Dixit",
      "Zombicide",
    ]);
  });

  it("départage par nom à égalité et ne mute pas l'entrée", () => {
    const games = [c, b, a];
    const out = sortLibraryGames(games, "note", new Map());
    expect(out.map((g) => g.name)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(games.map((g) => g.id)).toEqual(["c", "b", "a"]);
  });
});

// ─── Compte du panneau « Filtres » ──────────────────────────────────────────

describe("toFilterFacets + withoutPanelFilters", () => {
  const games = [
    makeGame({ name: "Azul", minPlayers: 2, maxPlayers: 4, durationMax: 45 }),
    makeGame({
      name: "Root",
      minPlayers: 2,
      maxPlayers: 4,
      durationMax: 90,
      complexity: 3.8,
    }),
    makeGame({
      name: "Skyjo",
      minPlayers: 2,
      maxPlayers: 8,
      durationMax: 30,
      complexity: 1.1,
    }),
    makeGame({
      name: "Ark Nova",
      minPlayers: 1,
      maxPlayers: 4,
      durationMax: 150,
    }),
    makeGame({
      name: "Azul Pavillon",
      minPlayers: 2,
      maxPlayers: 4,
      types: [makeTag("abstrait")],
    }),
  ];

  it("compte comme le serveur, recherche comprise", () => {
    const f: LibraryFilterValues = {
      ...defaults(),
      q: "azul",
      players: 4,
      maxDuration: 60,
    };
    const server = applyLibraryFilters(games, f);
    // Le serveur applique la recherche ; le navigateur, le reste.
    const facets = toFilterFacets(
      applyLibraryFilters(games, withoutPanelFilters(f)),
    );
    const browser = applyLibraryFilters(facets, {
      ...f,
      q: "",
    });
    expect(browser.map((g) => g.name)).toEqual(server.map((g) => g.name));
  });

  it("n'envoie ni description, ni éditeur, ni auteur", () => {
    const [facet] = toFilterFacets([
      makeGame({
        description: "Un long texte",
        publisher: "Next Move",
        designer: "M. Kiesling",
      }),
    ]);
    expect(facet).not.toHaveProperty("description");
    expect(facet).not.toHaveProperty("publisher");
    expect(facet).not.toHaveProperty("designer");
  });

  it("withoutPanelFilters garde recherche, vue et tri", () => {
    const f: LibraryFilterValues = {
      ...defaults(),
      q: "root",
      view: "table",
      sort: "note",
      players: 3,
      typeIds: ["coop"],
      hideExtensions: true,
    };
    expect(withoutPanelFilters(f)).toEqual({
      ...defaults(),
      q: "root",
      view: "table",
      sort: "note",
    });
  });
});

// ─── État vide : adresses et filtres actifs ─────────────────────────────────

describe("libraryHref", () => {
  it("omet les valeurs par défaut", () => {
    expect(libraryHref(defaults())).toBe("/");
  });

  it("n'écrit « connus » qu'avec une durée ou une complexité max", () => {
    expect(libraryHref({ ...defaults(), knownOnly: true })).toBe("/");
    expect(libraryHref({ ...defaults(), knownOnly: true, maxDuration: 30 })).toBe(
      "/?maxDuration=30&connus=1",
    );
    expect(libraryHref({ ...defaults(), incomplete: true })).toBe("/?incomplet=1");
  });

  it("écrit le tri alphabétique, qui n'est plus le défaut", () => {
    expect(libraryHref({ ...defaults(), sort: "nom" })).toBe("/?sort=nom");
  });

  it("relit exactement ce que parseLibraryFilters écrit", () => {
    const f: LibraryFilterValues = {
      ...defaults(),
      q: "azul",
      players: 4,
      maxComplexity: 2.5,
      minComplexity: null,
      typeIds: ["coop", "famille"],
      hideExtensions: true,
      sort: "dormance",
      view: "table",
    };
    const qs = libraryHref(f).split("?")[1];
    expect(
      parseLibraryFilters(Object.fromEntries(new URLSearchParams(qs))),
    ).toEqual(f);
  });
});

describe("describeActiveFilters", () => {
  const tags = [{ id: "coop", name: "Coopératif", emoji: "🤝" }];

  it("liste recherche, filtres et tags, chacun retirable", () => {
    const f: LibraryFilterValues = {
      ...defaults(),
      q: "root",
      players: 1,
      maxComplexity: 2.5,
      minComplexity: null,
      typeIds: ["coop", "inconnu"],
    };
    const active = describeActiveFilters(f, tags);
    expect(active.map((a) => a.label)).toEqual([
      "« root »",
      "1 joueur",
      "Complexité ≤ 2,5",
      "🤝 Coopératif",
    ]);
    expect(active[1].without.players).toBeNull();
    expect(active[3].without.typeIds).toEqual(["inconnu"]);
    // Retirer un filtre laisse les autres en place.
    expect(active[0].without.players).toBe(1);
  });

  it("ne liste rien sans filtre", () => {
    expect(describeActiveFilters(defaults(), tags)).toEqual([]);
  });
});

 describe("R58 guest catalogue filters",()=>{it("ignores forged private shelves and sort keys, preserves allowed filters",()=>{for(const sort of ["prix","rangement","parties","dormance"]){expect(parseGuestLibraryFilters({sort,rayon:"prets",incomplet:"1",players:"4",minScore:"8",view:"table"})).toMatchObject({sort:"note",shelf:undefined,incomplete:false,players:4,minRating:8,view:"table"});}expect(parseGuestLibraryFilters({sort:"bgg",rayon:"extensions",tags:"t",q:"x".repeat(150)})).toMatchObject({sort:"bgg",shelf:"extensions",typeIds:["t"],q:"x".repeat(100)});});});
