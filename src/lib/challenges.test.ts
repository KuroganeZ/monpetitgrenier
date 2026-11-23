import { describe, expect, it } from "vitest";
import {
  closestChallenge,
  computeChallenges,
  parisYear,
  TODO_COUNT,
  type Challenge,
  type ChallengeGame,
  type ChallengeId,
  type ChallengeInput,
  type ChallengeNight,
  type ChallengePlay,
} from "./challenges";

const NOW = new Date("2026-11-15T12:00:00Z");
const LAST_YEAR = new Date("2025-06-01T12:00:00Z");
const IMPORT_DAY = new Date("2026-01-10T12:00:00Z");

function game(id: string, over: Partial<ChallengeGame> = {}): ChallengeGame {
  return {
    id,
    name: id,
    rating: null,
    playedBefore: false,
    createdAt: IMPORT_DAY,
    isBase: true,
    inCollection: true,
    onShelf: true,
    ...over,
  };
}

function plays(gameId: string, count: number, at = "2026-03-01T20:00:00Z"): ChallengePlay[] {
  return Array.from({ length: count }, () => ({ gameId, playedAt: new Date(at) }));
}

function night(id: string, date: string, over: Partial<ChallengeNight> = {}): ChallengeNight {
  return { id, title: `Soirée ${id}`, date: new Date(date), datePending: false, ...over };
}

function run(over: Partial<ChallengeInput>) {
  return computeChallenges({ games: [], plays: [], nights: [], now: NOW, ...over });
}

function find(list: Challenge[], id: ChallengeId): Challenge {
  const c = list.find((x) => x.id === id);
  if (!c) throw new Error(`défi ${id} absent`);
  return c;
}

describe("parisYear", () => {
  it("compte le réveillon à l'heure de Paris", () => {
    // 31 décembre, 23 h 30 à Paris = 22 h 30 UTC : encore l'année finissante.
    expect(parisYear(new Date("2026-12-31T22:30:00Z"))).toBe(2026);
    // 1er janvier 0 h 30 à Paris = 31 décembre 23 h 30 UTC : déjà la suivante.
    expect(parisYear(new Date("2026-12-31T23:30:00Z"))).toBe(2027);
  });
});

describe("jamais joués", () => {
  it("compte les jeux dont la première partie a lieu cette année", () => {
    const c = find(
      run({
        games: [game("a"), game("b"), game("c"), game("d", { isBase: false })],
        plays: [
          ...plays("a", 2),
          // b : déjà joué l'an dernier, ce n'est pas une découverte.
          { gameId: "b", playedAt: LAST_YEAR },
          ...plays("b", 1),
          // d : une extension ne compte pas.
          ...plays("d", 1),
        ],
      }),
      "jamais-joues",
    );
    expect(c.progress).toBe(1);
    expect(c.target).toBe(5);
    expect(c.done).toBe(false);
    expect(c.score).toBeCloseTo(0.2);
  });

  it("ne compte pas un jeu déjà joué avant le journal", () => {
    const c = find(
      run({ games: [game("a", { playedBefore: true })], plays: plays("a", 1) }),
      "jamais-joues",
    );
    expect(c.progress).toBe(0);
  });

  it("compte un jeu vendu depuis", () => {
    const c = find(
      run({ games: [game("a", { inCollection: false })], plays: plays("a", 1) }),
      "jamais-joues",
    );
    expect(c.progress).toBe(1);
  });

  it("propose les jeux jamais joués de l'étagère, les mieux notés d'abord", () => {
    const c = find(
      run({
        games: [
          game("Azul", { rating: 6 }),
          game("Brass", { rating: 10 }),
          game("Carcassonne"),
          game("Dixit", { rating: 8 }),
          game("Prêté", { onShelf: false, rating: 10 }),
          game("Vendu", { inCollection: false, rating: 10 }),
          game("Extension", { isBase: false, rating: 10 }),
          game("Connu", { playedBefore: true, rating: 10 }),
          game("Joué", { rating: 10 }),
        ],
        plays: [{ gameId: "Joué", playedAt: LAST_YEAR }],
      }),
      "jamais-joues",
    );
    expect(c.todo.map((t) => t.label)).toEqual(["Brass", "Dixit", "Azul"]);
    expect(c.todo[0].href).toBe("/library/Brass");
    expect(c.todoMore).toBe(1);
  });

  it("est atteint à 5", () => {
    const names = ["a", "b", "c", "d", "e"];
    const c = find(
      run({ games: names.map((n) => game(n)), plays: names.flatMap((n) => plays(n, 1)) }),
      "jamais-joues",
    );
    expect(c.done).toBe(true);
    expect(c.score).toBe(1);
  });
});

describe("10 × 10", () => {
  it("compte les jeux joués 10 fois cette année", () => {
    const c = find(
      run({
        games: [game("a"), game("b"), game("c")],
        plays: [
          ...plays("a", 10),
          ...plays("b", 12),
          ...plays("c", 7),
          // L'an dernier ne compte pas.
          ...plays("c", 5, "2025-05-01T20:00:00Z"),
        ],
      }),
      "dix-fois-dix",
    );
    expect(c.progress).toBe(2);
    expect(c.target).toBe(10);
    // 10 + 10 (plafonné) + 7 sur 100 parties utiles.
    expect(c.score).toBeCloseTo(0.27);
    expect(c.todo).toEqual([
      { id: "c", label: "c", href: "/library/c", detail: "7 / 10" },
    ]);
  });

  it("propose les jeux les plus joués d'abord, hors jeux vendus", () => {
    const c = find(
      run({
        games: [game("a"), game("b"), game("v", { inCollection: false })],
        plays: [...plays("a", 2), ...plays("b", 5), ...plays("v", 9)],
      }),
      "dix-fois-dix",
    );
    expect(c.todo.map((t) => t.id)).toEqual(["b", "a"]);
  });
});

describe("variété", () => {
  it("compte chaque jeu de base joué cette année une seule fois", () => {
    const c = find(
      run({
        games: [game("a"), game("b"), game("x", { isBase: false }), game("old")],
        plays: [
          ...plays("a", 3),
          ...plays("b", 1),
          ...plays("x", 1),
          { gameId: "old", playedAt: LAST_YEAR },
        ],
      }),
      "variete",
    );
    expect(c.progress).toBe(2);
    expect(c.target).toBe(25);
    expect(c.todo.map((t) => t.id)).toEqual(["old"]);
  });

  it("dit quand tout l'étagère est sortie", () => {
    const c = find(run({ games: [game("a")], plays: plays("a", 1) }), "variete");
    expect(c.todo).toEqual([]);
    expect(c.todoEmpty).toBeTruthy();
  });
});

describe("soirées", () => {
  it("compte les soirées passées de l'année, à la date décidée", () => {
    const c = find(
      run({
        nights: [
          night("a", "2026-02-01T19:00:00Z"),
          night("b", "2026-10-01T19:00:00Z"),
          night("old", "2025-12-01T19:00:00Z"),
          night("next", "2026-11-22T19:00:00Z"),
          night("poll", "2026-12-05T19:00:00Z", { datePending: true }),
          night("2027", "2027-01-05T19:00:00Z"),
        ],
      }),
      "soirees",
    );
    expect(c.progress).toBe(2);
    expect(c.target).toBe(12);
    expect(c.todo.map((t) => t.id)).toEqual(["next", "poll"]);
    expect(c.todo[0].href).toBe("/nights/next");
    expect(c.todo[1].detail).toBe("date à choisir");
    expect(c.action?.href).toBe("/nights/new");
  });
});

describe("tout noter", () => {
  it("porte sur toute la collection de base", () => {
    const c = find(
      run({
        games: [
          game("a", { rating: 8 }),
          game("b"),
          game("x", { isBase: false }),
          game("v", { inCollection: false }),
        ],
      }),
      "tout-noter",
    );
    expect(c.progress).toBe(1);
    expect(c.target).toBe(2);
    expect(c.yearly).toBe(false);
    expect(c.action?.href).toBe("/tri");
  });

  it("n'offre plus de lien une fois tout noté", () => {
    const c = find(run({ games: [game("a", { rating: 8 })] }), "tout-noter");
    expect(c.done).toBe(true);
    expect(c.action).toBeUndefined();
  });

  it("disparaît sans collection", () => {
    expect(run({}).some((c) => c.id === "tout-noter")).toBe(false);
  });
});

describe("nouveautés", () => {
  it("écarte le jour de l'import", () => {
    const list = run({
      games: [
        game("import"),
        game("n1", { createdAt: new Date("2026-04-01T12:00:00Z") }),
        game("n2", { createdAt: new Date("2026-09-01T12:00:00Z") }),
        game("n3", { createdAt: new Date("2026-06-01T12:00:00Z") }),
      ],
      plays: plays("n1", 1),
    });
    const c = find(list, "nouveautes");
    expect(c.progress).toBe(1);
    expect(c.target).toBe(3);
    // Les plus anciennement entrées d'abord : elles attendent depuis plus longtemps.
    expect(c.todo.map((t) => t.id)).toEqual(["n3", "n2"]);
  });

  it("écarte les jeux entrés les années passées", () => {
    const c = find(
      run({
        games: [
          game("first", { createdAt: new Date("2024-01-01T12:00:00Z") }),
          game("old", { createdAt: LAST_YEAR }),
          game("new", { createdAt: new Date("2026-04-01T12:00:00Z") }),
        ],
      }),
      "nouveautes",
    );
    expect(c.todo.map((t) => t.id)).toEqual(["new"]);
  });

  it("disparaît quand seul l'import a eu lieu cette année", () => {
    const list = run({ games: [game("a"), game("b")] });
    expect(list.some((c) => c.id === "nouveautes")).toBe(false);
  });
});

describe("liste à faire", () => {
  it(`montre ${TODO_COUNT} éléments et compte le reste`, () => {
    const games = Array.from({ length: 10 }, (_, i) => game(`g${i}`));
    const c = find(run({ games }), "jamais-joues");
    expect(c.todo).toHaveLength(TODO_COUNT);
    expect(c.todoMore).toBe(10 - TODO_COUNT);
  });
});

describe("closestChallenge", () => {
  const base = { description: "", todo: [], todoMore: 0, yearly: true };
  const mk = (id: ChallengeId, progress: number, target: number, score = progress / target): Challenge => ({
    ...base,
    id,
    title: id,
    progress,
    target,
    score,
    done: progress >= target,
  });

  it("prend le meilleur avancement parmi les défis en cours", () => {
    expect(
      closestChallenge([mk("variete", 5, 25), mk("jamais-joues", 3, 5), mk("soirees", 12, 12)])?.id,
    ).toBe("jamais-joues");
  });

  it("départage par le chemin restant", () => {
    expect(closestChallenge([mk("tout-noter", 50, 100), mk("jamais-joues", 2, 4)])?.id).toBe(
      "jamais-joues",
    );
  });

  it("utilise l'avancement fin (10 × 10)", () => {
    expect(
      closestChallenge([mk("dix-fois-dix", 0, 10, 0.6), mk("variete", 10, 25)])?.id,
    ).toBe("dix-fois-dix");
  });

  it("rend null quand tout est atteint", () => {
    expect(closestChallenge([mk("soirees", 12, 12)])).toBeNull();
    expect(closestChallenge([])).toBeNull();
  });
});
