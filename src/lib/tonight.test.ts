import { describe, expect, it } from "vitest";
import {
  drawAnother,
  explainPick,
  parseTonightParams,
  pickTonight,
  tonightHref,
  tonightSummary,
  tonightTimeLabel,
  type TonightGame,
} from "./tonight";

function game(over: Partial<TonightGame> & { id: string }): TonightGame {
  return {
    name: over.id,
    minPlayers: 2,
    maxPlayers: 6,
    complexity: 2,
    durationMin: 30,
    durationMax: 60,
    neverPlayed: false,
    isRecentlyPlayed: false,
    ...over,
  };
}

describe("pickTonight", () => {
  it("exclut les jeux hors nombre de joueurs", () => {
    const games = [
      game({ id: "duo", minPlayers: 2, maxPlayers: 2 }),
      game({ id: "groupe", minPlayers: 4, maxPlayers: 8 }),
    ];
    expect(pickTonight(games, { players: 5, maxMinutes: null, mood: "tous", envie: "tous" }).map((g) => g.id)).toEqual(["groupe"]);
  });

  it("exclut les jeux trop longs mais garde durée inconnue", () => {
    const games = [
      game({ id: "long", durationMax: 120 }),
      game({ id: "court", durationMax: 45 }),
      game({ id: "inconnu", durationMin: null, durationMax: null }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: 60, mood: "tous", envie: "tous" }).map((g) => g.id);
    expect(ids).toContain("court");
    expect(ids).toContain("inconnu");
    expect(ids).not.toContain("long");
  });

  it("filtre par humeur avec chevauchement aux bornes et tolère complexité nulle", () => {
    const games = [
      game({ id: "party", complexity: 1.2 }),
      game({ id: "pivot", complexity: 2 }),
      game({ id: "lourd", complexity: 3.8 }),
      game({ id: "sans", complexity: null }),
    ];
    const q = { players: 3, maxMinutes: null, envie: "tous" as const };
    expect(pickTonight(games, { ...q, mood: "leger" }).map((g) => g.id)).toEqual(
      expect.arrayContaining(["party", "pivot", "sans"]),
    );
    expect(pickTonight(games, { ...q, mood: "expert" }).map((g) => g.id)).toEqual(
      expect.arrayContaining(["lourd", "sans"]),
    );
    expect(pickTonight(games, { ...q, mood: "expert" }).map((g) => g.id)).not.toContain("party");
  });

  it("« valeur sûre » remonte les déjà-joués sans exclure les autres", () => {
    const games = [
      game({ id: "neuf", neverPlayed: true }),
      game({ id: "classique", neverPlayed: false }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "sur" }).map((g) => g.id);
    expect(ids).toEqual(["classique", "neuf"]);
  });

  it("« valeur sûre » : les mieux notés d'abord, les non notés entre 3★ et 2★", () => {
    const games = [
      game({ id: "bof", rating: 4 }),
      game({ id: "inconnu", rating: null }),
      game({ id: "coeur", rating: 10 }),
      game({ id: "sympa", rating: 6 }),
      game({ id: "neuf", neverPlayed: true, rating: 10 }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "sur" }).map((g) => g.id);
    // Les déjà-joués d'abord (même un 5★ jamais sorti passe après).
    expect(ids).toEqual(["coeur", "sympa", "inconnu", "bof", "neuf"]);
  });

  it("« peu importe » ne trie pas par note", () => {
    const games = [
      game({ id: "simple", complexity: 1, rating: 4 }),
      game({ id: "coeur", complexity: 3, rating: 10 }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "tous" }).map((g) => g.id);
    expect(ids).toEqual(["simple", "coeur"]);
  });

  it("« nouveauté » remonte les jamais-sortis", () => {
    const games = [
      game({ id: "classique", neverPlayed: false }),
      game({ id: "neuf", neverPlayed: true }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "nouveaute" }).map((g) => g.id);
    expect(ids).toEqual(["neuf", "classique"]);
  });

  it("à préférence égale, applique le score (variété puis simplicité)", () => {
    const games = [
      game({ id: "recent", isRecentlyPlayed: true, complexity: 1 }),
      game({ id: "complexe", complexity: 3 }),
      game({ id: "simple", complexity: 1.5 }),
    ];
    const ids = pickTonight(games, { players: 3, maxMinutes: null, mood: "tous", envie: "tous" }).map((g) => g.id);
    expect(ids).toEqual(["simple", "complexe", "recent"]);
  });
});

// ─── explainPick ────────────────────────────────────────────────────────────

describe("explainPick", () => {
  const NOW = new Date("2026-07-21T12:00:00Z");
  const daysAgo = (n: number) =>
    new Date(NOW.getTime() - n * 86_400_000);

  it("jamais joué → découverte, avant toute autre raison", () => {
    const g = game({
      id: "neuf",
      neverPlayed: true,
      isRecentlyPlayed: true,
      priceCents: null,
    });
    expect(explainPick(g, NOW)).toEqual({
      kind: "decouverte",
      label: "Jamais sorti de sa boîte",
    });
  });

  it("5★ → coup de cœur, avant l'amortissement", () => {
    const g = game({
      id: "coeur",
      rating: 10,
      playCount: 1,
      priceCents: 6000,
      lastPlayedAt: daysAgo(10),
    });
    expect(explainPick(g, NOW)).toEqual({
      kind: "coup-de-coeur",
      label: "Coup de cœur",
    });
  });

  it("5★ qui dort → le délai dans la même phrase", () => {
    const g = game({ id: "coeur", rating: 10, lastPlayedAt: daysAgo(200) });
    expect(explainPick(g, NOW)).toEqual({
      kind: "coup-de-coeur",
      label: "Coup de cœur, pas sorti depuis 6 mois",
    });
  });

  it("5★ jamais sorti → reste une découverte", () => {
    const g = game({ id: "neuf", rating: 10, neverPlayed: true });
    expect(explainPick(g, NOW).kind).toBe("decouverte");
  });

  it("4★ → pas de coup de cœur", () => {
    const g = game({ id: "bien", rating: 8, lastPlayedAt: daysAgo(10) });
    expect(explainPick(g, NOW).kind).not.toBe("coup-de-coeur");
  });

  it("jamais joué ET payé → mentionne l'argent déjà dépensé", () => {
    const g = game({ id: "cher", neverPlayed: true, priceCents: 4500 });
    expect(explainPick(g, NOW).label).toBe("Jamais sorti — et déjà payé");
  });

  it("déjà joué sans date → dort depuis longtemps", () => {
    const g = game({ id: "vieux", lastPlayedAt: null, playCount: 0 });
    expect(explainPick(g, NOW)).toEqual({
      kind: "dormant",
      label: "Pas sorti depuis longtemps",
    });
  });

  it("coût par partie élevé → à amortir, avec le montant", () => {
    const g = game({
      id: "cher",
      playCount: 2,
      priceCents: 6000, // 30 €/partie
      lastPlayedAt: daysAgo(10),
    });
    expect(explainPick(g, NOW)).toEqual({
      kind: "amortir",
      label: "À amortir — 30 € la partie",
    });
  });

  it("coût par partie faible → pas d'argument d'amortissement", () => {
    const g = game({
      id: "rentable",
      playCount: 20,
      priceCents: 6000, // 3 €/partie
      lastPlayedAt: daysAgo(10),
      isRecentlyPlayed: true,
    });
    expect(explainPick(g, NOW).kind).toBe("recent");
  });

  it("dormant → délai humain en mois", () => {
    const g = game({ id: "dort", playCount: 3, lastPlayedAt: daysAgo(150) });
    expect(explainPick(g, NOW)).toEqual({
      kind: "dormant",
      label: "Pas sorti depuis 5 mois",
    });
  });

  it("dormant depuis plus d'un an → délai en années", () => {
    const g = game({ id: "vieux", playCount: 1, lastPlayedAt: daysAgo(800) });
    expect(explainPick(g, NOW).label).toBe("Pas sorti depuis 2 ans");
  });

  it("joué il y a peu → pas dormant", () => {
    const g = game({ id: "frais", playCount: 4, lastPlayedAt: daysAgo(20) });
    expect(explainPick(g, NOW).kind).toBe("valeur-sure");
  });

  it("sans donnée de prix ni de date → valeur sûre", () => {
    expect(explainPick(game({ id: "nu" }), NOW).kind).toBe("valeur-sure");
  });

  it("ne divise jamais par zéro quand le prix existe sans partie", () => {
    const g = game({ id: "zero", playCount: 0, priceCents: 5000 });
    expect(() => explainPick(g, NOW)).not.toThrow();
    expect(explainPick(g, NOW).label).not.toContain("Infinity");
    expect(explainPick(g, NOW).label).not.toContain("NaN");
  });
});

describe("parseTonightParams", () => {
  it("reste fermé sans ?soir=1", () => {
    expect(parseTonightParams({ joueurs: "4" })).toEqual({ open: false, query: null });
  });

  it("s'ouvre sans requête tant que le nombre de joueurs manque", () => {
    expect(parseTonightParams({ soir: "1" })).toEqual({ open: true, query: null });
    expect(parseTonightParams({ soir: "1", joueurs: "0" }).query).toBeNull();
  });

  it("lit une requête complète et ignore les valeurs inconnues", () => {
    expect(
      parseTonightParams({ soir: "1", joueurs: "4", temps: "60", humeur: "leger", envie: "nimporte" }),
    ).toEqual({
      open: true,
      query: { players: 4, maxMinutes: 60, mood: "leger", envie: "tous" },
    });
  });
});

describe("tonightHref", () => {
  it("fait l'aller-retour avec parseTonightParams", () => {
    const q = { players: 5, maxMinutes: 90, mood: "expert" as const, envie: "sur" as const };
    const sp = Object.fromEntries(new URL(tonightHref(q), "http://x").searchParams);
    expect(parseTonightParams(sp).query).toEqual(q);
  });

  it("omet ce qui vaut « peu importe »", () => {
    expect(tonightHref({ players: 2, maxMinutes: null, mood: "tous", envie: "tous" })).toBe(
      "/?soir=1&joueurs=2",
    );
  });
});

describe("tonightSummary", () => {
  it("résume en une ligne", () => {
    expect(
      tonightSummary({ players: 4, maxMinutes: 60, mood: "leger", envie: "nouveaute" }),
    ).toBe("4 joueurs · 1 h · léger · découverte");
    expect(tonightSummary({ players: 1, maxMinutes: null, mood: "tous", envie: "tous" })).toBe(
      "1 joueur",
    );
  });
});

describe("temps de mise en place", () => {
  const query = {
    players: 3,
    maxMinutes: 60,
    mood: "tous",
    envie: "tous",
  } as const;
  const ids = (games: TonightGame[]) =>
    pickTonight(games, query).map((g) => g.id);

  it("compte l'installation dans le temps disponible", () => {
    expect(
      ids([
        game({ id: "juste", durationMax: 50, setupMinutes: 10 }),
        game({ id: "trop", durationMax: 50, setupMinutes: 15 }),
      ]),
    ).toEqual(["juste"]);
  });

  it("n'ajoute l'explication qu'à un jeu jamais joué", () => {
    const base = { durationMax: 55, explainMinutes: 10 };
    expect(
      ids([
        game({ id: "connu", ...base }),
        game({ id: "neuf", neverPlayed: true, ...base }),
      ]),
    ).toEqual(["connu"]);
  });

  it("estime l'explication d'après la complexité si elle manque", () => {
    expect(
      ids([
        game({ id: "leger", neverPlayed: true, durationMax: 50, complexity: 2 }),
        game({ id: "expert", neverPlayed: true, durationMax: 50, complexity: 4 }),
      ]),
    ).toEqual(["leger"]);
  });

  it("n'exclut pas un jeu de durée inconnue", () => {
    expect(
      ids([
        game({
          id: "inconnu",
          durationMin: null,
          durationMax: null,
          neverPlayed: true,
          setupMinutes: 90,
        }),
      ]),
    ).toEqual(["inconnu"]);
  });
});

describe("tonightTimeLabel", () => {
  it("dit seulement la durée pour un jeu connu sans installation", () => {
    expect(tonightTimeLabel(game({ id: "a", durationMax: 45 }))).toBe("45 min");
  });

  it("signale une explication estimée", () => {
    expect(
      tonightTimeLabel(
        game({ id: "a", durationMax: 45, neverPlayed: true, complexity: 2.3 }),
      ),
    ).toBe("45 min + ~10 min d'explication");
  });

  it("ne met pas de ~ sur une explication saisie", () => {
    expect(
      tonightTimeLabel(
        game({ id: "a", durationMax: 45, neverPlayed: true, explainMinutes: 12 }),
      ),
    ).toBe("45 min + 12 min d'explication");
  });

  it("additionne installation et explication", () => {
    expect(
      tonightTimeLabel(
        game({
          id: "a",
          durationMax: 45,
          neverPlayed: true,
          complexity: 3,
          setupMinutes: 10,
        }),
      ),
    ).toBe("45 min + ~25 min de mise en place");
  });

  it("dit l'installation seule pour un jeu déjà joué", () => {
    expect(
      tonightTimeLabel(game({ id: "a", durationMax: 45, setupMinutes: 10 })),
    ).toBe("45 min + 10 min d'installation");
  });

  it("ne dit rien sans durée de partie", () => {
    expect(
      tonightTimeLabel(game({ id: "a", durationMin: null, durationMax: null })),
    ).toBeNull();
  });
});

describe("drawAnother", () => {
  it("tire dans la liste au premier coup", () => {
    expect(drawAnother(4, null, () => 0.5)).toBe(2);
  });

  it("ne retombe jamais sur le jeu précédent", () => {
    for (const r of [0, 0.34, 0.5, 0.67, 0.999]) {
      const next = drawAnother(4, 1, () => r);
      expect(next).not.toBe(1);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(4);
    }
  });

  it("reste sur le seul jeu possible", () => {
    expect(drawAnother(1, 0, () => 0.9)).toBe(0);
  });
});

describe("nombre de joueurs idéal", () => {
  const query = {
    players: 4,
    maxMinutes: null,
    mood: "tous",
    envie: "tous",
  } as const;

  it("fait remonter un jeu idéal à ce nombre, sans exclure les autres", () => {
    const ids = pickTonight(
      [
        game({ id: "autre", bestPlayers: [2] }),
        game({ id: "sans-sondage" }),
        game({ id: "ideal", bestPlayers: [3, 4] }),
      ],
      query,
    ).map((g) => g.id);
    expect(ids[0]).toBe("ideal");
    expect(ids).toHaveLength(3);
  });

  it("laisse passer l'envie du soir avant", () => {
    const ids = pickTonight(
      [
        game({ id: "ideal-connu", bestPlayers: [4] }),
        game({ id: "neuf", neverPlayed: true }),
      ],
      { ...query, envie: "nouveaute" },
    ).map((g) => g.id);
    expect(ids).toEqual(["neuf", "ideal-connu"]);
  });
});
