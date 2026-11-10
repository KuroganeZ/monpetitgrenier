import { describe, expect, it } from "vitest";
import {
  computeCostPerPlay,
  formatBestPlayers,
  formatDurationWords,
  formatLevel,
  formatPrice,
} from "./format-game";

// Intl insère une espace insécable avant € (et comme séparateur de
// milliers) : on normalise pour des assertions lisibles.
const norm = (s: string) => s.replace(/ | /g, " ");

describe("formatPrice", () => {
  it("omet les décimales sur un montant rond", () => {
    expect(norm(formatPrice(4000))).toBe("40 €");
  });

  it("garde deux décimales sinon", () => {
    expect(norm(formatPrice(3490))).toBe("34,90 €");
  });

  it("gère un prix nul", () => {
    expect(norm(formatPrice(0))).toBe("0 €");
  });
});

describe("computeCostPerPlay", () => {
  it("ne retourne rien sans prix saisi", () => {
    expect(computeCostPerPlay(null, 5)).toEqual({ kind: "none" });
  });

  it("évite la division par zéro sur un jeu jamais joué", () => {
    const result = computeCostPerPlay(6000, 0);
    expect(result.kind).toBe("never-played");
    if (result.kind === "never-played") {
      expect(norm(result.price)).toBe("60 €");
    }
  });

  it("traite un compteur négatif comme jamais joué", () => {
    expect(computeCostPerPlay(6000, -1).kind).toBe("never-played");
  });

  it("divise le prix par le nombre de parties", () => {
    const result = computeCostPerPlay(6000, 4);
    expect(result.kind).toBe("value");
    if (result.kind === "value") {
      expect(norm(result.perPlay)).toBe("15 €");
      expect(norm(result.price)).toBe("60 €");
      expect(result.playCount).toBe(4);
    }
  });

  it("arrondit au centime le plus proche", () => {
    const result = computeCostPerPlay(5000, 3);
    // 5000 / 3 = 1666,67 centimes → 16,67 €
    if (result.kind === "value") {
      expect(norm(result.perPlay)).toBe("16,67 €");
    }
  });

  it("une seule partie coûte le prix entier", () => {
    const result = computeCostPerPlay(3490, 1);
    if (result.kind === "value") {
      expect(norm(result.perPlay)).toBe("34,90 €");
    }
  });
});

describe("formatBestPlayers", () => {
  it("ne dit rien sans nombre idéal", () => {
    expect(formatBestPlayers([])).toBeNull();
  });

  it("écrit un nombre seul", () => {
    expect(formatBestPlayers([4])).toBe("4");
  });

  it("resserre les nombres qui se suivent", () => {
    expect(formatBestPlayers([3, 4])).toBe("3–4");
    expect(formatBestPlayers([2, 3, 4])).toBe("2–4");
  });

  it("sépare les nombres isolés", () => {
    expect(formatBestPlayers([3, 5])).toBe("3 ou 5");
    expect(formatBestPlayers([2, 4, 5, 7])).toBe("2, 4–5 ou 7");
  });
});

describe("formatDurationWords", () => {
  it("écrit une durée unique", () => {
    expect(formatDurationWords(30, 30)).toBe("30 min");
    expect(formatDurationWords(null, 60)).toBe("1 h");
    expect(formatDurationWords(90, null)).toBe("1 h 30");
    expect(formatDurationWords(65, 65)).toBe("1 h 05");
  });

  it("n'écrit l'unité qu'une fois quand elle est commune", () => {
    expect(formatDurationWords(10, 20)).toBe("10 à 20 min");
    expect(formatDurationWords(60, 120)).toBe("1 à 2 h");
  });

  it("garde les deux unités sinon", () => {
    expect(formatDurationWords(60, 90)).toBe("1 h à 1 h 30");
    expect(formatDurationWords(45, 60)).toBe("45 min à 1 h");
    expect(formatDurationWords(80, 160)).toBe("1 h 20 à 2 h 40");
  });

  it("renvoie null sans durée", () => {
    expect(formatDurationWords(null, null)).toBeNull();
  });
});

describe("formatLevel", () => {
  it("range la complexité BGG en trois niveaux", () => {
    expect(formatLevel(1)).toBe("Léger");
    expect(formatLevel(2)).toBe("Léger");
    expect(formatLevel(2.4)).toBe("Familial +");
    expect(formatLevel(3)).toBe("Familial +");
    expect(formatLevel(3.8)).toBe("Expert");
    expect(formatLevel(null)).toBeNull();
  });
});
