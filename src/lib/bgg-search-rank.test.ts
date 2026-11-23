import { describe, expect, it } from "vitest";
import type { BggGameDetails, BggSearchResult } from "./bgg-parse";
import {
  enrichResult,
  matchScore,
  parseBggIdInput,
  pickSearchCandidates,
  rankSearchResults,
  resultFromDetails,
} from "./bgg-search-rank";

function result(
  bggId: number,
  name: string,
  extra: Partial<BggSearchResult> = {},
): BggSearchResult {
  return { bggId, name, yearPublished: null, isExpansion: false, ...extra };
}

function details(bggId: number, extra: Partial<BggGameDetails> = {}): BggGameDetails {
  return {
    bggId,
    name: "Catan",
    alternateNames: [],
    yearPublished: 1995,
    isExpansion: false,
    usersRated: 100,
    bggRating: 7.1,
    bestPlayers: [],
    description: null,
    imageUrl: null,
    thumbnailUrl: "https://example.com/t.jpg",
    minPlayers: 3,
    maxPlayers: 4,
    minPlayTime: 60,
    maxPlayTime: 120,
    minAge: 10,
    complexity: 2.3,
    publisher: null,
    designer: null,
    categories: [],
    mechanics: [],
    ...extra,
  };
}

describe("parseBggIdInput", () => {
  it("reconnaît un lien de page BGG, avec ou sans https", () => {
    expect(parseBggIdInput("https://boardgamegeek.com/boardgame/13/catan")).toEqual({
      id: 13,
      kind: "url",
    });
    expect(parseBggIdInput("boardgamegeek.com/boardgame/822")).toEqual({
      id: 822,
      kind: "url",
    });
    expect(
      parseBggIdInput("https://www.boardgamegeek.com/boardgameexpansion/325/catan-seafarers"),
    ).toEqual({ id: 325, kind: "url" });
  });

  it("reconnaît un numéro seul, en le marquant ambigu", () => {
    expect(parseBggIdInput(" 13 ")).toEqual({ id: 13, kind: "number" });
  });

  it("ignore le reste", () => {
    expect(parseBggIdInput("catan")).toBeNull();
    expect(parseBggIdInput("7 Wonders")).toBeNull();
    expect(parseBggIdInput("0")).toBeNull();
    expect(parseBggIdInput("https://example.com/boardgame/13")).toBeNull();
    expect(parseBggIdInput("")).toBeNull();
  });
});

describe("matchScore", () => {
  it("compare sans casse ni accents", () => {
    expect(matchScore("Catane", "catane")).toBe(3);
    expect(matchScore("Pokémon", "pokemon")).toBe(3);
  });

  it("gradue identique > commence par > contient > rien", () => {
    expect(matchScore("Catan", "catan")).toBe(3);
    expect(matchScore("Catan Junior", "catan")).toBe(2);
    expect(matchScore("Star Trek: Catan", "catan")).toBe(1);
    expect(matchScore("Carcassonne", "catan")).toBe(0);
  });
});

describe("pickSearchCandidates", () => {
  it("garde les noms les plus proches, dans la limite donnée", () => {
    const picked = pickSearchCandidates(
      [
        result(1, "Star Trek: Catan"),
        result(2, "Catan Junior"),
        result(3, "Catan"),
        result(4, "Autre chose"),
      ],
      "catan",
      2,
    );
    expect(picked.map((r) => r.bggId)).toEqual([3, 2]);
  });

  it("dédoublonne un jeu trouvé par deux de ses noms", () => {
    const picked = pickSearchCandidates(
      [result(13, "Die Siedler von Catan"), result(13, "Catan")],
      "catan",
      10,
    );
    expect(picked).toHaveLength(1);
    expect(picked[0].name).toBe("Catan");
  });
});

describe("rankSearchResults", () => {
  // Le vrai problème : chercher « catan » renvoyait des dizaines de
  // variantes obscures, le jeu de base noyé au milieu.
  it("met le titre exact en tête, puis les plus populaires", () => {
    const ranked = rankSearchResults(
      [
        result(1, "Catan: Obscure Fan Map", { usersRated: 12 }),
        result(2, "Catan: Seafarers", { usersRated: 30000, isExpansion: true }),
        result(3, "Catan", { usersRated: 120000 }),
        result(4, "Catan Junior", { usersRated: 5000 }),
      ],
      "catan",
    );
    expect(ranked.map((r) => r.bggId)).toEqual([3, 2, 4, 1]);
  });

  it("place les résultats sans popularité connue en dernier", () => {
    const ranked = rankSearchResults(
      [result(1, "Catan A"), result(2, "Catan B", { usersRated: 3 })],
      "catan",
    );
    expect(ranked.map((r) => r.bggId)).toEqual([2, 1]);
  });
});

describe("enrichResult", () => {
  it("ajoute vignette, joueurs, durée et popularité", () => {
    const r = enrichResult(result(13, "Catan"), details(13));
    expect(r).toMatchObject({
      thumbnailUrl: "https://example.com/t.jpg",
      minPlayers: 3,
      maxPlayers: 4,
      minPlayTime: 60,
      maxPlayTime: 120,
      usersRated: 100,
      yearPublished: 1995,
      primaryName: null,
    });
  });

  it("signale le nom principal quand on a trouvé un nom alternatif", () => {
    const r = enrichResult(
      result(9209, "Les Aventuriers du Rail"),
      details(9209, { name: "Ticket to Ride" }),
    );
    expect(r.name).toBe("Les Aventuriers du Rail");
    expect(r.primaryName).toBe("Ticket to Ride");
  });

  it("renvoie le résultat tel quel sans détails", () => {
    const r = result(1, "Seul");
    expect(enrichResult(r, undefined)).toBe(r);
  });
});

describe("resultFromDetails", () => {
  it("construit un résultat complet pour un ajout par lien", () => {
    expect(resultFromDetails(details(13))).toMatchObject({
      bggId: 13,
      name: "Catan",
      yearPublished: 1995,
      thumbnailUrl: "https://example.com/t.jpg",
    });
  });
});
