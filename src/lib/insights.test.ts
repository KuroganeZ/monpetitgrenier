import { describe, expect, it } from "vitest";
import { computeInsights, partingCandidates, type InsightGame } from "./insights";

const NOW = new Date("2026-07-21T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function g(over: Partial<InsightGame> & { id: string }): InsightGame {
  return {
    name: over.id,
    priceCents: null,
    typeNames: [],
    playCount: 0,
    ...over,
  };
}

/** Collection minimale (5 jeux) pour franchir le seuil. */
function filler(n: number): InsightGame[] {
  return Array.from({ length: n }, (_, i) => g({ id: `f${i}`, playCount: 1 }));
}

function ids(list: { id: string }[]) {
  return list.map((i) => i.id);
}

describe("computeInsights — garde-fous", () => {
  it("ne dit rien sur une collection trop petite", () => {
    expect(computeInsights([g({ id: "a" })], [], NOW)).toEqual([]);
  });

  it("ne parle pas d'argent dormant si aucun prix n'est saisi", () => {
    const games = [...filler(4), g({ id: "neuf", playCount: 0 })];
    expect(ids(computeInsights(games, [], NOW))).not.toContain("argent-dormant");
  });

  it("ne commente pas le rythme quand aucune partie sur 60 jours", () => {
    const out = computeInsights(filler(6), [daysAgo(200)], NOW);
    expect(ids(out)).not.toContain("rythme");
  });
});

describe("computeInsights — argent dormant", () => {
  it("additionne le prix des jeux jamais sortis", () => {
    const games = [
      ...filler(4),
      g({ id: "a", playCount: 0, priceCents: 4500 }),
      g({ id: "b", playCount: 0, priceCents: 2000 }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "argent-dormant",
    )!;
    expect(insight.title).toBe("65 € attendent leur première partie");
    expect(insight.detail).toBe("2 jeux jamais sortis de sa boîte.");
  });

  it("ne compte pas un jeu déjà joué sans date", () => {
    const games = [
      ...filler(4),
      g({ id: "a", playCount: 0, priceCents: 4500 }),
      g({ id: "vieux", playCount: 0, priceCents: 2000, playedBefore: true }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "argent-dormant",
    )!;
    expect(insight.title).toBe("45 € attendent leur première partie");
  });

  it("dit combien de jeux dormants ont un prix quand tous ne l'ont pas", () => {
    const games = [
      ...filler(4),
      g({ id: "avecPrix", playCount: 0, priceCents: 3000 }),
      g({ id: "sansPrix1", playCount: 0 }),
      g({ id: "sansPrix2", playCount: 0 }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "argent-dormant",
    )!;
    // La somme ne couvre qu'un jeu : le détail doit le dire, sinon
    // « 30 € » à côté de « 3 jeux » serait trompeur.
    expect(insight.title).toBe("30 € attendent leur première partie");
    expect(insight.detail).toBe(
      "Sur 3 jeux jamais sortis, 1 a un prix renseigné.",
    );
  });

  it("ignore le prix des jeux déjà joués", () => {
    const games = [
      ...filler(4),
      g({ id: "joue", playCount: 3, priceCents: 9900 }),
      g({ id: "neuf", playCount: 0, priceCents: 1000 }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "argent-dormant",
    )!;
    expect(insight.title).toBe("10 € attendent leur première partie");
  });
});

describe("computeInsights — meilleur investissement", () => {
  it("retient le coût par partie le plus bas", () => {
    const games = [
      ...filler(4),
      g({ id: "cher", name: "Cher", playCount: 2, priceCents: 6000 }), // 30 €
      g({ id: "rentable", name: "Rentable", playCount: 10, priceCents: 5000 }), // 5 €
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "meilleur-investissement",
    )!;
    expect(insight.title).toContain("Rentable");
    expect(insight.detail).toContain("5 €");
    expect(insight.gameId).toBe("rentable");
  });

  it("exclut les jeux à une seule partie (pas encore un rapport)", () => {
    const games = [
      ...filler(4),
      g({ id: "une", playCount: 1, priceCents: 100 }),
    ];
    expect(ids(computeInsights(games, [], NOW))).not.toContain(
      "meilleur-investissement",
    );
  });
});

describe("computeInsights — rythme", () => {
  it("compte les PARTIES, pas les jeux", () => {
    // 3 parties récentes, 1 seule avant : même jeu joué plusieurs fois.
    const dates = [daysAgo(2), daysAgo(5), daysAgo(20), daysAgo(45)];
    const insight = computeInsights(filler(6), dates, NOW).find(
      (i) => i.id === "rythme",
    )!;
    expect(insight.tone).toBe("positif");
    expect(insight.detail).toContain("3 parties");
    expect(insight.detail).toContain("contre 1");
  });

  it("signale un ralentissement sans culpabiliser", () => {
    const dates = [daysAgo(40), daysAgo(45), daysAgo(50)];
    const insight = computeInsights(filler(6), dates, NOW).find(
      (i) => i.id === "rythme",
    )!;
    expect(insight.tone).toBe("neutre");
    expect(insight.title).toBe("Le rythme a ralenti");
  });

  it("ne dit rien quand le rythme est stable", () => {
    const dates = [daysAgo(10), daysAgo(40)];
    expect(ids(computeInsights(filler(6), dates, NOW))).not.toContain("rythme");
  });
});

describe("computeInsights — style délaissé", () => {
  it("signale un tag à partir de 3 jeux jamais sortis", () => {
    const games = [
      ...filler(4),
      g({ id: "a", playCount: 0, typeNames: ["Party game"] }),
      g({ id: "b", playCount: 0, typeNames: ["Party game"] }),
      g({ id: "c", playCount: 0, typeNames: ["Party game"] }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "style-delaisse",
    )!;
    expect(insight.title).toContain("Party game");
    expect(insight.detail).toContain("3");
  });

  it("se tait en dessous de 3 (coïncidence, pas tendance)", () => {
    const games = [
      ...filler(4),
      g({ id: "a", playCount: 0, typeNames: ["Expert"] }),
      g({ id: "b", playCount: 0, typeNames: ["Expert"] }),
    ];
    expect(ids(computeInsights(games, [], NOW))).not.toContain("style-delaisse");
  });
});

describe("computeInsights — part explorée", () => {
  it("calcule le pourcentage de jeux sortis au moins une fois", () => {
    const games = [
      g({ id: "a", playCount: 1 }),
      g({ id: "b", playCount: 2 }),
      g({ id: "c", playCount: 0 }),
      g({ id: "d", playCount: 0 }),
      g({ id: "e", playCount: 0 }),
    ];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "collection-exploree",
    )!;
    expect(insight.title).toBe("40 % de ta collection a servi");
    expect(insight.detail).toBe("2 jeux sur 5 sont sortis au moins une fois.");
  });

  it("passe en ton positif au-delà de 75 %", () => {
    const games = [...filler(4), g({ id: "z", playCount: 0 })];
    const insight = computeInsights(games, [], NOW).find(
      (i) => i.id === "collection-exploree",
    )!;
    expect(insight.title).toBe("80 % de ta collection a servi");
    expect(insight.tone).toBe("positif");
  });
});

describe("jeux endormis et candidats au départ", () => {
  const NOW = new Date("2026-06-01T12:00:00Z");
  const monthsAgo = (n: number) => new Date(NOW.getTime() - n * 30 * 86_400_000);
  let n = 0;
  const g = (overrides: Partial<InsightGame> = {}): InsightGame => ({
    id: `p${++n}`,
    name: `Jeu ${n}`,
    priceCents: null,
    typeNames: [],
    playCount: 0,
    addedAt: monthsAgo(30),
    lastPlayedAt: null,
    rating: null,
    ...overrides,
  });

  it("propose les jeux anciens jamais sortis, endormis ou mal notés", () => {
    const list = partingCandidates(
      [
        g({ name: "Jamais", addedAt: monthsAgo(14) }),
        g({ name: "Endormi", playCount: 3, lastPlayedAt: monthsAgo(26) }),
        g({ name: "Déçu", playCount: 2, lastPlayedAt: monthsAgo(2), rating: 4 }),
        g({ name: "Avant le journal", playedBefore: true, addedAt: monthsAgo(20) }),
      ],
      NOW,
    );
    expect(Object.fromEntries(list.map((c) => [c.name, c.reason]))).toEqual({
      Jamais: "Jamais sorti en 14 mois",
      Endormi: "Pas sorti depuis 2 ans",
      Déçu: "Noté 4/10",
      "Avant le journal": "Pas ressorti depuis 20 mois",
    });
    // Les plus anciens sommeils d'abord ; le déçu joué récemment en dernier.
    expect(list[0].name).toBe("Endormi");
    expect(list.at(-1)?.name).toBe("Déçu");
  });

  it("cumule la note et le sommeil", () => {
    const [c] = partingCandidates(
      [g({ playCount: 1, lastPlayedAt: monthsAgo(15), rating: 4.5 })],
      NOW,
    );
    expect(c.reason).toBe("Noté 4,5/10, pas sorti depuis 15 mois");
  });

  it("épargne les jeux récents, joués dans l'année, ou qu'on aime", () => {
    expect(
      partingCandidates(
        [
          g({ addedAt: monthsAgo(3) }),
          g({ playCount: 4, lastPlayedAt: monthsAgo(4) }),
          g({ rating: 8 }),
          g({ playCount: 1, lastPlayedAt: monthsAgo(30), rating: 10 }),
        ],
        NOW,
      ),
    ).toEqual([]);
  });

  it("limite la liste", () => {
    const many = Array.from({ length: 12 }, () => g());
    expect(partingCandidates(many, NOW)).toHaveLength(8);
    expect(partingCandidates(many, NOW, 3)).toHaveLength(3);
  });

  it("dit quelle part de la collection dort depuis un an", () => {
    const games = [
      g(),
      g(),
      g({ playCount: 1, lastPlayedAt: monthsAgo(20) }),
      g({ playCount: 5, lastPlayedAt: monthsAgo(1) }),
      g({ playCount: 5, lastPlayedAt: monthsAgo(2) }),
      // Acheté récemment : pas compté.
      g({ addedAt: monthsAgo(2) }),
    ];
    const insight = computeInsights(games, [], NOW).find((i) => i.id === "collection-dormante");
    expect(insight?.title).toBe("60 % de tes jeux ne sont pas sortis depuis un an");
    expect(insight?.detail).toContain("3 jeux sur les 5");
  });

  it("se tait quand peu de jeux dorment", () => {
    const games = Array.from({ length: 6 }, () =>
      g({ playCount: 2, lastPlayedAt: monthsAgo(1) }),
    );
    expect(
      computeInsights(games, [], NOW).some((i) => i.id === "collection-dormante"),
    ).toBe(false);
  });
});
