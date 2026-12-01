// « Ta partie » pré-remplie : d'où vient le nombre de joueurs suggéré, et
// ce que la feuille en fait.

import { describe, expect, it } from "vitest";
import { applyHint, liveDraftHint, liveDraftKey, liveDraftPlayers, nightHint } from "./party-hint";

describe("suggestion du nombre de joueurs", () => {
  it("lit les joueurs d'une partie en cours, et ignore un brouillon vide ou abîmé", () => {
    const draft = JSON.stringify({ direction: "HIGHEST", lines: [{ name: "A" }, { name: "B" }, { name: "C" }] });
    expect(liveDraftPlayers(draft)).toBe(3);
    expect(liveDraftPlayers(JSON.stringify({ lines: [] }))).toBeNull();
    expect(liveDraftPlayers("{pas du json")).toBeNull();
    expect(liveDraftPlayers(null)).toBeNull();
    expect(liveDraftKey("abc")).toBe("mpg:partie-en-cours:abc");
  });

  it("compte l'organisateur avec les « oui » de la soirée", () => {
    expect(nightHint("Soirée jeux", 4)).toEqual({
      joueurs: 5,
      source: "D'après la soirée « Soirée jeux » : 4 oui + l'organisateur",
    });
    expect(liveDraftHint(1).source).toBe("D'après la partie en cours : 1 joueur");
  });

  it("coche le nombre s'il est dans les limites du jeu, sinon l'explique", () => {
    expect(applyHint(nightHint("S", 3), [1, 2, 3, 4])).toEqual({
      value: "4",
      note: "D'après la soirée « S » : 3 oui + l'organisateur",
    });
    expect(applyHint(nightHint("S", 5), [1, 2, 3, 4])).toEqual({
      value: "",
      note: "D'après la soirée « S » : 5 oui + l'organisateur. Ce jeu se joue de 1 à 4 : choisis le nombre de joueurs.",
    });
  });
});
