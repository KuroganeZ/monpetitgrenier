import { describe, expect, it } from "vitest";
import {
  csvCell,
  exportFileName,
  toCsv,
  toJson,
  type ExportGame,
} from "./collection-export";

function game(overrides: Partial<ExportGame> = {}): ExportGame {
  return {
    name: "Azul",
    parentName: null,
    minPlayers: 2,
    maxPlayers: 4,
    durationMin: 30,
    durationMax: 45,
    complexity: 1.76,
    minAge: 8,
    rating: 9,
    comment: null,
    bggRating: 7.8,
    tags: ["Abstrait", "Familial"],
    storageLocation: "Étagère salon",
    priceCents: 3490,
    playCount: 12,
    lastPlayedAt: new Date("2026-10-31T21:30:00Z"),
    playedBefore: false,
    publisher: "Plan B Games",
    designer: "Michael Kiesling",
    bggId: 230802,
    createdAt: new Date("2026-01-15T10:00:00Z"),
    partedAt: null,
    ...overrides,
  };
}

/** Lignes du CSV, sans le BOM ni la ligne vide finale. */
function lines(csv: string): string[] {
  return csv.slice(1).split("\r\n").slice(0, -1);
}

describe("csvCell", () => {
  it("laisse vide une valeur absente", () => {
    expect(csvCell(null)).toBe("");
  });

  it("écrit les nombres avec une virgule décimale", () => {
    expect(csvCell(7.84)).toBe("7,84");
    expect(csvCell(3)).toBe("3");
  });

  it("met entre guillemets un texte avec ; ou guillemet, en doublant ceux-ci", () => {
    expect(csvCell("Pierre; papier")).toBe('"Pierre; papier"');
    expect(csvCell('Le "meilleur"')).toBe('"Le ""meilleur"""');
  });

  it("met entre guillemets un texte sur plusieurs lignes", () => {
    expect(csvCell("ligne 1\nligne 2")).toBe('"ligne 1\nligne 2"');
  });

  it("neutralise un texte qui serait lu comme une formule", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+33")).toBe("'+33");
    expect(csvCell("@chat")).toBe("'@chat");
    expect(csvCell("-")).toBe("'-");
  });

  it("ne touche pas aux accents", () => {
    expect(csvCell("Étagère salon")).toBe("Étagère salon");
  });
});

describe("toCsv", () => {
  it("commence par le BOM UTF-8 et finit par CRLF", () => {
    const csv = toCsv([game()]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("écrit l'en-tête puis une ligne par jeu, séparées par ;", () => {
    const [header, row] = lines(toCsv([game()]));
    expect(header.split(";")).toEqual([
      "Nom",
      "Statut",
      "Extension de",
      "Joueurs min",
      "Joueurs max",
      "Durée min (min)",
      "Durée max (min)",
      "Complexité (sur 5)",
      "Âge min",
      "Ma note (sur 5)",
      "Mon commentaire",
      "Note BGG (sur 10)",
      "Tags",
      "Rangement",
      "Prix (€)",
      "Parties",
      "Dernière partie",
      "Joué avant le journal",
      "Éditeur",
      "Auteur",
      "N° BGG",
      "Lien BGG",
      "Ajouté le",
      "Parti le",
      "Ma note (sur 10)",
    ]);
    expect(row.split(";")).toEqual([
      "Azul",
      "Collection",
      "",
      "2",
      "4",
      "30",
      "45",
      "1,76",
      "8",
      "4,5",
      "",
      "7,8",
      "Abstrait, Familial",
      "Étagère salon",
      "34,90",
      "12",
      "2026-10-31",
      "non",
      "Plan B Games",
      "Michael Kiesling",
      "230802",
      "https://boardgamegeek.com/boardgame/230802",
      "2026-01-15",
      "",
      "9",
    ]);
  });

  it("conserve un demi-point sur 10 et son équivalent historique sans arrondi", () => {
    const [, row] = lines(toCsv([game({ rating: 8.5 })]));
    const cells = row.split(";");
    expect(cells[9]).toBe("4,25"); // legacy /5
    expect(cells[11]).toBe("7,8"); // BGG non modifié
    expect(cells[24]).toBe("8,5");
    expect(JSON.parse(toJson([game({ rating: 8.5 })], new Date())).games[0]).toMatchObject({
      rating: 4.25,
      ratingOutOf10: 8.5,
      bggRating: 7.8,
    });
  });

  it("dit qu'un jeu est parti, et quand", () => {
    const [, row] = lines(
      toCsv([game({ partedAt: new Date("2026-11-09T18:00:00Z") })]),
    );
    const cells = row.split(";");
    expect(cells[1]).toBe("Parti");
    expect(cells[23]).toBe("2026-11-09"); // ancienne colonne « Parti le » inchangée
    expect(cells[24]).toBe("9"); // nouvelle note sur 10
  });

  it("écrit un jeu manuel sans lien BGG", () => {
    const [, row] = lines(
      toCsv([
        game({
          bggId: null,
          tags: [],
          priceCents: null,
          lastPlayedAt: null,
          playCount: 0,
        }),
      ]),
    );
    const cells = row.split(";");
    expect(cells[1]).toBe("Collection");
    expect(cells[12]).toBe(""); // tags
    expect(cells[14]).toBe(""); // prix
    expect(cells[16]).toBe(""); // dernière partie
    expect(cells[20]).toBe(""); // n° BGG
    expect(cells[21]).toBe(""); // lien BGG
  });

  it("date la dernière partie au jour de Paris", () => {
    // Minuit et demi à Paris le 1er novembre = 23 h 30 UTC le 31 octobre.
    const [, row] = lines(
      toCsv([game({ lastPlayedAt: new Date("2026-10-31T23:30:00Z") })]),
    );
    expect(row.split(";")[16]).toBe("2026-11-01");
  });

  it("n'écrit que l'en-tête pour une collection vide", () => {
    expect(lines(toCsv([]))).toHaveLength(1);
  });
});

describe("toJson", () => {
  it("garde des valeurs brutes : nombres, dates ISO, tags en tableau", () => {
    const data = JSON.parse(toJson([game()], new Date("2026-11-03T08:00:00Z")));
    expect(data.exportedAt).toBe("2026-11-03T08:00:00.000Z");
    expect(data.count).toBe(1);
    expect(data.games[0]).toMatchObject({
      name: "Azul",
      status: "collection",
      players: { min: 2, max: 4 },
      durationMinutes: { min: 30, max: 45 },
      complexity: 1.76,
      rating: 4.5,
      ratingOutOf10: 9,
      bggRating: 7.8,
      tags: ["Abstrait", "Familial"],
      price: 34.9,
      playCount: 12,
      lastPlayedAt: "2026-10-31T21:30:00.000Z",
      bggUrl: "https://boardgamegeek.com/boardgame/230802",
      addedAt: "2026-01-15T10:00:00.000Z",
    });
  });

  it("marque la collection et laisse null ce qui manque", () => {
    const data = JSON.parse(
      toJson(
        [game({ priceCents: null, bggId: null, rating: null })],
        new Date(),
      ),
    );
    expect(data.games[0]).toMatchObject({
      status: "collection",
      price: null,
      rating: null,
      ratingOutOf10: null,
      bggId: null,
      bggUrl: null,
    });
  });
});

describe("exportFileName", () => {
  it("date le fichier au jour de Paris", () => {
    // 0 h 30 à Paris le 3 novembre = 23 h 30 UTC le 2.
    expect(exportFileName("csv", new Date("2026-11-02T23:30:00Z"))).toBe(
      "mon-petit-grenier-2026-11-03.csv",
    );
    expect(exportFileName("json", new Date("2026-11-03T12:00:00Z"))).toBe(
      "mon-petit-grenier-2026-11-03.json",
    );
  });
});
