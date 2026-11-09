import { describe, expect, it } from "vitest";
import {
  computeCostPerPlay,
  formatBestPlayers,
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
