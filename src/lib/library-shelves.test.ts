import { expect, it } from "vitest";
import { libraryShelves } from "./library-shelves";
import { applyLibraryFilters, libraryGameHref, libraryHref, parseLibraryFilters } from "./library-filters";

it("sépare découverte, retour et parties récentes sans suggérer un prêt", () => {
  const games = ["neuf", "ancien", "récent", "prêt", "extension"].map(id => ({
    id, parentGameId: id === "extension" ? "ancien" : null,
    loans: id === "prêt" ? [{}] : [],
  }));
  const r = libraryShelves(games, new Set(["ancien","récent"]), new Set(["récent"]));
  expect(r.collection).toHaveLength(5);
  expect(r.disponibles).toEqual(games.slice(0,3));
  expect(r.decouverte).toEqual([games[0]]);
  expect(r.ressortir).toEqual([games[1]]);
  expect(r.prets).toEqual([games[3]]);
  expect(r.extensions).toEqual([games[4]]);
});

it("conserve le rayon, le tri et la recherche dans le lien de retour", () => {
  const f = parseLibraryFilters({ rayon:"prets", q:"île", sort:"nom", view:"table" });
  const params = new URLSearchParams(libraryHref(f).slice(2));
  expect(params.get("rayon")).toBe("prets");
  expect(parseLibraryFilters(Object.fromEntries(params))).toEqual(f);
});

it.each(["constructor", "__proto__", "inconnu"])("ignore un rayon invalide %s", rayon => {
  expect(libraryHref(parseLibraryFilters({ rayon }))).toBe("/");
});

it("retrouve les titres sans accents avec apostrophe droite et ligature", () => {
  const games = [{
    name: "L’île au cœur", minPlayers: 1, maxPlayers: 3, durationMin: 15,
    durationMax: 30, complexity: 1, parentGame: null, personalNote: null, types: [],
  }];
  expect(applyLibraryFilters(games, parseLibraryFilters({ q: "L'ILE au coeur" }))).toEqual(games);
});

it("isole les intentions de la dormance, les conserve cumulables et ignore les absents", () => {
  const games = ["jeu", "étude", "les deux", "dormant", "extension", "nul"].map(id => ({
    id, parentGameId: id === "extension" ? "jeu" : null, loans: [],
  }));
  const focus = new Map([
    ["jeu", { play: true, learn: false }],
    ["étude", { play: false, learn: true }],
    ["les deux", { play: true, learn: true }],
    ["extension", { play: true, learn: true }],
    ["nul", { play: false, learn: false }],
    ["parti", { play: true, learn: true }],
  ]);
  const result = libraryShelves(games, new Set(["dormant"]), new Set(), focus);
  expect(result.bientot.map(g => g.id)).toEqual(["jeu", "étude", "les deux", "extension"]);
  expect(result["bientot-jouer"].map(g => g.id)).toEqual(["jeu", "les deux", "extension"]);
  expect(result["bientot-apprendre"].map(g => g.id)).toEqual(["étude", "les deux", "extension"]);
  expect(result.ressortir.map(g => g.id)).toEqual(["dormant"]);
  expect(libraryHref(parseLibraryFilters({ rayon: "bientot-apprendre", q: "île" })))
    .toBe("/?rayon=bientot-apprendre&q=%C3%AEle");
});

it("rend le contexte exact en grille et liste, même sans rayon et avec des caractères réservés", () => {
  for (const f of [parseLibraryFilters({ q: "L’île 50% & cœur + Root", sort: "nom", ordre: "inverse", view: "table", minScore: "8,5" }), parseLibraryFilters({ rayon: "bientot-apprendre", q: "île", players: "3" })]) {
    const link = new URL(libraryGameHref("c1", f), "https://example.test");
    const retour = link.searchParams.get("retour")!;
    expect(libraryHref(parseLibraryFilters(Object.fromEntries(new URLSearchParams(retour))))).toBe(libraryHref(f));
  }
  expect(libraryGameHref("c1", parseLibraryFilters({}))).toBe("/library/c1");
});
