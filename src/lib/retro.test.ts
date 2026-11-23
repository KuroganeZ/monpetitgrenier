import { describe, expect, it } from "vitest";
import {
  buildRetroCards,
  countLabel,
  defaultRetroYear,
  isRetroCardId,
  isRetroSeason,
  parseRetroYear,
  pickBusiestNight,
  pickDiscovery,
  uniqueNames,
  type RetroData,
} from "./retro";

const EMPTY: RetroData = {
  year: 2026,
  playCount: 0,
  nightCount: 0,
  distinctGames: 0,
  newGames: 0,
  topGames: [],
  winners: [],
  busiestNight: null,
  discovery: null,
  faithful: [],
};

const FULL: RetroData = {
  year: 2026,
  playCount: 48,
  nightCount: 14,
  distinctGames: 21,
  newGames: 1,
  topGames: [
    { name: "Catan", cover: "https://cf.geekdo-images.com/c.jpg", playCount: 12 },
    { name: "Azul", cover: null, playCount: 8 },
    { name: "Skyjo", cover: null, playCount: 1 },
  ],
  winners: [
    { name: "Léa", winCount: 14, totalPlays: 30 },
    { name: "Marc", winCount: 9, totalPlays: 25 },
  ],
  busiestNight: {
    title: "Le grand soir",
    date: new Date("2026-03-14T19:00:00Z"),
    people: ["Léa", "Marc", "Zoé"],
    gamesPlayed: 4,
  },
  discovery: {
    name: "Cascadia",
    cover: null,
    firstPlayedAt: new Date("2026-02-03T19:00:00Z"),
    playCount: 7,
  },
  faithful: [
    { name: "Marc", nightCount: 11 },
    { name: "Zoé", nightCount: 3 },
    { name: "Paul", nightCount: 1 },
  ],
};

describe("countLabel", () => {
  it("accorde au pluriel au-delà de 1", () => {
    expect(countLabel(1, "partie")).toBe("1 partie");
    expect(countLabel(12, "partie")).toBe("12 parties");
    expect(countLabel(2, "jeu", "jeux")).toBe("2 jeux");
    expect(countLabel(0, "partie")).toBe("0 partie");
  });
});

describe("années", () => {
  it("raconte l'année en cours, sauf en janvier", () => {
    expect(defaultRetroYear(new Date(2026, 11, 15))).toBe(2026);
    expect(defaultRetroYear(new Date(2026, 5, 1))).toBe(2026);
    expect(defaultRetroYear(new Date(2027, 0, 10))).toBe(2026);
  });

  it("ne propose la rétro qu'en décembre et janvier", () => {
    expect(isRetroSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isRetroSeason(new Date(2027, 0, 31))).toBe(true);
    expect(isRetroSeason(new Date(2026, 10, 30))).toBe(false);
  });

  it("refuse ce qui n'est pas une année passée ou en cours", () => {
    const now = new Date(2026, 10, 15);
    expect(parseRetroYear("2026", now)).toBe(2026);
    expect(parseRetroYear("2019", now)).toBe(2019);
    expect(parseRetroYear("2027", now)).toBeNull();
    expect(parseRetroYear("1999", now)).toBeNull();
    expect(parseRetroYear("26", now)).toBeNull();
    expect(parseRetroYear("2026abc", now)).toBeNull();
  });

  it("reconnaît les cartes", () => {
    expect(isRetroCardId("jeux")).toBe(true);
    expect(isRetroCardId("autre")).toBe(false);
  });
});

describe("pickBusiestNight", () => {
  const night = (title: string, people: string[], gamesPlayed = 0, day = 1) => ({
    title,
    date: new Date(2026, 0, day),
    people,
    gamesPlayed,
  });

  it("prend celle qui a le plus de présents", () => {
    expect(
      pickBusiestNight([night("A", ["a", "b"]), night("B", ["a", "b", "c"])])?.title,
    ).toBe("B");
  });

  it("départage par les jeux joués, puis la plus ancienne", () => {
    expect(
      pickBusiestNight([night("A", ["a", "b"], 1), night("B", ["a", "b"], 3)])?.title,
    ).toBe("B");
    expect(
      pickBusiestNight([night("Tard", ["a", "b"], 1, 20), night("Tôt", ["a", "b"], 1, 2)])
        ?.title,
    ).toBe("Tôt");
  });

  it("ne retient pas une soirée à moins de deux", () => {
    expect(pickBusiestNight([night("Seul", ["a"])])).toBeNull();
    expect(pickBusiestNight([])).toBeNull();
  });
});

describe("pickDiscovery", () => {
  const game = (name: string, first: Date, playCount: number, playedBefore = false) => ({
    name,
    cover: null,
    firstPlayedAt: first,
    playCount,
    playedBefore,
  });

  it("prend le jeu découvert dans l'année le plus rejoué", () => {
    expect(
      pickDiscovery(
        [
          game("Ancien", new Date(2025, 5, 1), 20),
          game("Nouveau", new Date(2026, 2, 1), 5),
          game("Autre", new Date(2026, 1, 1), 2),
        ],
        2026,
      )?.name,
    ).toBe("Nouveau");
  });

  it("à égalité, le premier découvert", () => {
    expect(
      pickDiscovery(
        [game("Mars", new Date(2026, 2, 1), 3), game("Février", new Date(2026, 1, 1), 3)],
        2026,
      )?.name,
    ).toBe("Février");
  });

  it("écarte les jeux qu'on connaissait déjà", () => {
    expect(pickDiscovery([game("Connu", new Date(2026, 2, 1), 9, true)], 2026)).toBeNull();
  });

  it("ne déborde pas sur l'année suivante", () => {
    expect(pickDiscovery([game("Suivant", new Date(2027, 0, 1), 9)], 2026)).toBeNull();
  });
});

describe("uniqueNames", () => {
  it("retire les doublons de prénom, casse et espaces ignorés", () => {
    expect(uniqueNames(["Léa", " léa ", "", "Marc"])).toEqual(["Léa", "Marc"]);
  });
});

describe("buildRetroCards", () => {
  it("une année vide ne donne aucune carte", () => {
    expect(buildRetroCards(EMPTY)).toEqual([]);
  });

  it("une année pleine donne les six cartes, dans l'ordre", () => {
    expect(buildRetroCards(FULL).map((c) => c.id)).toEqual([
      "chiffres",
      "jeux",
      "gagnant",
      "soiree",
      "decouverte",
      "fidele",
    ]);
  });

  it("chiffres : n'écrit que les chiffres non nuls, au bon nombre", () => {
    const card = buildRetroCards({ ...FULL, newGames: 0 })[0]!;
    expect(card.title).toBe("2026");
    expect(card.stats).toEqual([
      { value: "48", label: "parties" },
      { value: "14", label: "soirées" },
      { value: "21", label: "jeux différents" },
    ]);
    expect(buildRetroCards(FULL)[0]!.stats?.at(-1)).toEqual({
      value: "1",
      label: "nouveau jeu",
    });
  });

  it("jeu de l'année : le premier en titre, les deux suivants au podium", () => {
    const card = buildRetroCards(FULL).find((c) => c.id === "jeux")!;
    expect(card.title).toBe("Catan");
    expect(card.sentence).toBe("12 parties");
    expect(card.cover).toBe("https://cf.geekdo-images.com/c.jpg");
    expect(card.podium).toEqual([
      { rank: 2, name: "Azul", detail: "8 parties" },
      { rank: 3, name: "Skyjo", detail: "1 partie" },
    ]);
  });

  it("gagnant : victoires sur parties jouées", () => {
    const card = buildRetroCards(FULL).find((c) => c.id === "gagnant")!;
    expect(card.title).toBe("Léa");
    expect(card.sentence).toBe("14 victoires en 30 parties");
    expect(card.people).toEqual(["Léa"]);
    expect(card.podium).toEqual([{ rank: 2, name: "Marc", detail: "9 victoires" }]);
  });

  it("soirée : présents, jeux et date", () => {
    const card = buildRetroCards(FULL).find((c) => c.id === "soiree")!;
    expect(card.title).toBe("Le grand soir");
    expect(card.sentence).toBe("3 présents · 4 jeux · 14 mars");
    expect(card.summary).toContain("« Le grand soir »");
  });

  it("soirée sans jeu joué : pas de « 0 jeu »", () => {
    const card = buildRetroCards({
      ...FULL,
      busiestNight: { ...FULL.busiestNight!, gamesPlayed: 0 },
    }).find((c) => c.id === "soiree")!;
    expect(card.sentence).toBe("3 présents · 14 mars");
  });

  it("découverte : parties depuis la première", () => {
    const card = buildRetroCards(FULL).find((c) => c.id === "decouverte")!;
    expect(card.sentence).toBe("7 parties depuis le 3 février");
  });

  it("pilier : soirées sur le total, podium sans ceux venus une fois", () => {
    const card = buildRetroCards(FULL).find((c) => c.id === "fidele")!;
    expect(card.title).toBe("Marc");
    expect(card.sentence).toBe("11 soirées sur 14");
    expect(card.podium).toEqual([{ rank: 2, name: "Zoé", detail: "3 soirées" }]);
  });

  it("pas de pilier pour un invité venu une seule fois", () => {
    const cards = buildRetroCards({ ...FULL, faithful: [{ name: "Paul", nightCount: 1 }] });
    expect(cards.some((c) => c.id === "fidele")).toBe(false);
  });

  it("parties à la maison seulement : pas de carte de soirée ni de pilier", () => {
    const cards = buildRetroCards({
      ...EMPTY,
      playCount: 3,
      distinctGames: 1,
      topGames: [{ name: "Azul", cover: null, playCount: 3 }],
    });
    expect(cards.map((c) => c.id)).toEqual(["chiffres", "jeux"]);
    expect(cards[0]!.stats).toEqual([
      { value: "3", label: "parties" },
      { value: "1", label: "jeu sorti" },
    ]);
  });
});
