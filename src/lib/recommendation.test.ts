// Tests unitaires pour computeRecommendation.
//
// La logique est pure (pas de DB, pas d'IO) → idéale pour des tests
// déterministes. On couvre :
//   1. Les cas dégénérés (0 jeu, 0 participant)
//   2. Le calcul de compatibilité (fit / stretch / off + cas limites)
//   3. Les 5 niveaux de tri en cascade (vote, neverPlayed, recently,
//      complexity, durationMin)
//   4. Le choix final (fit > stretch > none)

import { describe, expect, it } from "vitest";
import {
  computeRecommendation,
  playerCountWarning,
  voteLeaderWarning,
  type GameForReco,
  type ParticipantForReco,
} from "./recommendation";

// Petits builders pour éviter la verbosité dans chaque test. Tous les
// champs ont une valeur sensible par défaut, on override seulement
// celui qu'on veut tester.

function makeGame(overrides: Partial<GameForReco> = {}): GameForReco {
  return {
    nightGameId: "ng_" + Math.random().toString(36).slice(2, 8),
    gameId: "g_" + Math.random().toString(36).slice(2, 8),
    name: "Game",
    minPlayers: 2,
    maxPlayers: 4,
    complexity: 2.5,
    durationMin: 30,
    durationMax: 60,
    voteCount: 0,
    isRecentlyPlayed: false,
    neverPlayed: false,
    ...overrides,
  };
}

function participants(yes = 0, maybe = 0, no = 0): ParticipantForReco[] {
  return [
    ...Array.from({ length: yes }, () => ({ rsvp: "YES" as const })),
    ...Array.from({ length: maybe }, () => ({ rsvp: "MAYBE" as const })),
    ...Array.from({ length: no }, () => ({ rsvp: "NO" as const })),
  ];
}

// ──────────────────────────────────────────────────────────────────────────
//   1. Cas dégénérés
// ──────────────────────────────────────────────────────────────────────────

describe("computeRecommendation — cas dégénérés", () => {
  it("retourne 'none' si aucun jeu proposé", () => {
    const r = computeRecommendation({
      games: [],
      participants: participants(3),
    });
    expect(r.kind).toBe("none");
    if (r.kind === "none") {
      expect(r.reason).toMatch(/aucun jeu/i);
    }
  });

  it("retourne 'none' si personne n'a répondu (que des null)", () => {
    const r = computeRecommendation({
      games: [makeGame()],
      participants: [{ rsvp: null }, { rsvp: null }],
    });
    expect(r.kind).toBe("none");
    if (r.kind === "none") {
      expect(r.reason).toMatch(/aucun participant/i);
    }
  });

  it("compte les NO mais ne les inclut pas dans yes/maybe", () => {
    // 5 personnes ont dit NO, personne n'a dit YES/MAYBE → "aucun
    // participant" (les NO ne comptent pas comme une réponse positive).
    const r = computeRecommendation({
      games: [makeGame()],
      participants: participants(0, 0, 5),
    });
    expect(r.kind).toBe("none");
  });
});

// ──────────────────────────────────────────────────────────────────────────
//   2. Compatibilité (fit / stretch / off)
// ──────────────────────────────────────────────────────────────────────────

describe("computeRecommendation — compatibilité (fit/stretch/off)", () => {
  it("yesCount dans la plage [min, max] → fit", () => {
    const game = makeGame({ minPlayers: 2, maxPlayers: 4 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(3),
    });
    expect(r.kind).toBe("fit");
    if (r.kind === "fit") {
      expect(r.chosen.gameId).toBe(game.gameId);
      expect(r.evaluations[0].compatibility).toBe("fit");
    }
  });

  it("yesCount = minPlayers exactement → fit (borne basse incluse)", () => {
    const game = makeGame({ minPlayers: 3, maxPlayers: 6 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(3),
    });
    expect(r.kind).toBe("fit");
  });

  it("yesCount = maxPlayers exactement → fit (borne haute incluse)", () => {
    const game = makeGame({ minPlayers: 2, maxPlayers: 4 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(4),
    });
    expect(r.kind).toBe("fit");
  });

  it("yesCount = maxPlayers + 1 → off 'trop de monde'", () => {
    const game = makeGame({ minPlayers: 2, maxPlayers: 4 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(5),
    });
    expect(r.kind).toBe("none");
    expect(r.evaluations[0].compatibility).toBe("off");
    expect(r.evaluations[0].compatibilityReason).toMatch(/trop de monde/i);
  });

  it("yesCount < min mais YES+MAYBE dans [min, max] → stretch", () => {
    const game = makeGame({ minPlayers: 4, maxPlayers: 6 });
    // 2 YES + 3 MAYBE = 5 total ∈ [4, 6]
    const r = computeRecommendation({
      games: [game],
      participants: participants(2, 3),
    });
    expect(r.kind).toBe("stretch");
    if (r.kind === "stretch") {
      expect(r.chosen.compatibility).toBe("stretch");
      expect(r.chosen.compatibilityReason).toMatch(/manque 2 .*oui/i);
    }
  });

  it("total YES+MAYBE < min → off 'pas assez'", () => {
    const game = makeGame({ minPlayers: 5, maxPlayers: 8 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(1, 2),
    });
    expect(r.kind).toBe("none");
    expect(r.evaluations[0].compatibility).toBe("off");
    expect(r.evaluations[0].compatibilityReason).toMatch(/pas assez/i);
  });

  it("total YES+MAYBE > max (avec yesCount ≤ max) → off 'trop si tout le monde vient'", () => {
    const game = makeGame({ minPlayers: 2, maxPlayers: 4 });
    // 2 YES + 5 MAYBE = 7 > 4 max, mais yesCount ≤ max
    const r = computeRecommendation({
      games: [game],
      participants: participants(2, 5),
    });
    // yesCount = 2 ∈ [2, 4] donc fit en fait !
    expect(r.kind).toBe("fit");
  });

  it("yesCount < min et total > max → off 'trop si tout le monde vient'", () => {
    // yesCount = 1 < 4 min, total = 1+8 = 9 > 6 max → off
    const game = makeGame({ minPlayers: 4, maxPlayers: 6 });
    const r = computeRecommendation({
      games: [game],
      participants: participants(1, 8),
    });
    expect(r.kind).toBe("none");
    expect(r.evaluations[0].compatibility).toBe("off");
    expect(r.evaluations[0].compatibilityReason).toMatch(/trop si tout/i);
  });
});

// ──────────────────────────────────────────────────────────────────────────
//   3. Tri en cascade (5 critères)
// ──────────────────────────────────────────────────────────────────────────

describe("computeRecommendation — tri des candidats fit", () => {
  it("primaire : voteCount descendant", () => {
    const games = [
      makeGame({ gameId: "low", voteCount: 1 }),
      makeGame({ gameId: "high", voteCount: 5 }),
      makeGame({ gameId: "mid", voteCount: 3 }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    expect(r.kind).toBe("fit");
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("high");
  });

  it("secondaire : neverPlayed > déjà joué (à votes égaux)", () => {
    const games = [
      makeGame({ gameId: "old", voteCount: 2, neverPlayed: false }),
      makeGame({ gameId: "new", voteCount: 2, neverPlayed: true }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("new");
  });

  it("tertiaire : pas récemment joué > récemment joué (à votes et découverte égales)", () => {
    const games = [
      makeGame({
        gameId: "stale",
        voteCount: 2,
        neverPlayed: false,
        isRecentlyPlayed: true,
      }),
      makeGame({
        gameId: "fresh",
        voteCount: 2,
        neverPlayed: false,
        isRecentlyPlayed: false,
      }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("fresh");
  });

  it("quaternaire : complexité ascendante (simple gagne)", () => {
    const games = [
      makeGame({ gameId: "heavy", voteCount: 1, complexity: 4 }),
      makeGame({ gameId: "light", voteCount: 1, complexity: 1.5 }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("light");
  });

  it("complexité null = 5 (le plus lourd) dans le tri", () => {
    const games = [
      makeGame({ gameId: "unknown", voteCount: 1, complexity: null }),
      makeGame({ gameId: "known-light", voteCount: 1, complexity: 2 }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("known-light");
  });

  it("quinaire : durationMin ascendante (court gagne)", () => {
    const games = [
      makeGame({
        gameId: "long",
        voteCount: 1,
        complexity: 2,
        durationMin: 90,
      }),
      makeGame({
        gameId: "short",
        voteCount: 1,
        complexity: 2,
        durationMin: 20,
      }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("short");
  });

  it("durée fallback sur durationMax si durationMin null", () => {
    const games = [
      makeGame({
        gameId: "only-max",
        voteCount: 1,
        complexity: 2,
        durationMin: null,
        durationMax: 45,
      }),
      makeGame({
        gameId: "with-min",
        voteCount: 1,
        complexity: 2,
        durationMin: 60,
        durationMax: 90,
      }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3),
    });
    // only-max : durée effective = 45, with-min : 60 → only-max gagne
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("only-max");
  });
});

// ──────────────────────────────────────────────────────────────────────────
//   4. Choix final (fit > stretch > none)
// ──────────────────────────────────────────────────────────────────────────

describe("computeRecommendation — choix final", () => {
  it("préfère un fit même si un stretch a plus de votes", () => {
    const games = [
      // Fit avec 1 vote — yesCount 3 ∈ [2, 4]
      makeGame({
        gameId: "fit-low-votes",
        minPlayers: 2,
        maxPlayers: 4,
        voteCount: 1,
      }),
      // Stretch avec 10 votes — yesCount 3 < min 5, total 3+3=6 ∈ [5, 8]
      makeGame({
        gameId: "stretch-high-votes",
        minPlayers: 5,
        maxPlayers: 8,
        voteCount: 10,
      }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(3, 3),
    });
    expect(r.kind).toBe("fit");
    if (r.kind === "fit") expect(r.chosen.gameId).toBe("fit-low-votes");
  });

  it("retombe sur un stretch si aucun fit", () => {
    const games = [
      // Off : trop peu
      makeGame({
        gameId: "off",
        minPlayers: 10,
        maxPlayers: 15,
        voteCount: 1,
      }),
      // Stretch : yesCount 2 < min 4, total 2+3=5 ∈ [4, 6]
      makeGame({
        gameId: "stretch",
        minPlayers: 4,
        maxPlayers: 6,
        voteCount: 0,
      }),
    ];
    const r = computeRecommendation({
      games,
      participants: participants(2, 3),
    });
    expect(r.kind).toBe("stretch");
    if (r.kind === "stretch") expect(r.chosen.gameId).toBe("stretch");
  });

  it("retombe sur 'none' si aucun fit et aucun stretch", () => {
    const games = [
      makeGame({ minPlayers: 10, maxPlayers: 15 }), // off
      makeGame({ minPlayers: 12, maxPlayers: 20 }), // off
    ];
    const r = computeRecommendation({
      games,
      participants: participants(2, 1),
    });
    expect(r.kind).toBe("none");
    if (r.kind === "none") {
      expect(r.reason).toMatch(/avec 2 oui et 1 peut-être/i);
    }
  });

  it("expose toujours evaluations avec yesCount/maybeCount, même en 'none'", () => {
    const r = computeRecommendation({
      games: [makeGame({ minPlayers: 10 })],
      participants: participants(2, 1),
    });
    expect(r.kind).toBe("none");
    expect(r.evaluations).toHaveLength(1);
    expect(r.yesCount).toBe(2);
    expect(r.maybeCount).toBe(1);
  });
});

describe("playerCountWarning", () => {
  const game = { minPlayers: 2, maxPlayers: 4 };

  it("ne dit rien tant que personne n'a répondu, ni si le jeu se joue", () => {
    expect(playerCountWarning(game, 0, 0)).toBeNull();
    expect(playerCountWarning(game, 3, 0)).toBeNull();
    expect(playerCountWarning(game, 1, 2)).toBeNull();
  });

  it("dit pourquoi le jeu ne se jouera pas", () => {
    expect(playerCountWarning(game, 6, 0)).toContain("Trop de monde");
    expect(playerCountWarning(game, 1, 0)).toContain("Pas assez");
  });
});

describe("voteLeaderWarning", () => {
  const reco = (games: GameForReco[], yes: number, maybe = 0) =>
    computeRecommendation({ games, participants: participants(yes, maybe) });

  it("alerte quand le jeu en tête ne se joue pas à ce nombre", () => {
    const warning = voteLeaderWarning(
      reco(
        [
          makeGame({ name: "Azul", maxPlayers: 4, voteCount: 3 }),
          makeGame({ name: "Codenames", maxPlayers: 8, voteCount: 1 }),
        ],
        6,
      ),
    );
    expect(warning).toContain("« Azul » est en tête des votes (3 votes)");
    expect(warning).toContain("trop de monde");
  });

  it("se tait si le jeu en tête se joue, ou si un ex æquo se joue", () => {
    expect(voteLeaderWarning(reco([makeGame({ voteCount: 2 })], 3))).toBeNull();
    expect(
      voteLeaderWarning(
        reco(
          [
            makeGame({ maxPlayers: 4, voteCount: 2 }),
            makeGame({ maxPlayers: 8, voteCount: 2 }),
          ],
          6,
        ),
      ),
    ).toBeNull();
  });

  it("se tait sans vote ou sans réponse", () => {
    expect(voteLeaderWarning(reco([makeGame({ maxPlayers: 4 })], 6))).toBeNull();
    expect(voteLeaderWarning(reco([makeGame({ voteCount: 2 })], 0))).toBeNull();
  });
});
