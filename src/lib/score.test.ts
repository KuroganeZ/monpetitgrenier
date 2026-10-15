import { describe, expect, it } from "vitest";
import { deriveWinners, rankEntries, resultSentence } from "./score";

const e = (playerId: string, score: number | null) => ({ playerId, score });

describe("deriveWinners — le plus de points gagne", () => {
  it("désigne le meilleur score", () => {
    expect(
      deriveWinners([e("marc", 92), e("lea", 88), e("sarah", 71)], "HIGHEST"),
    ).toEqual(["marc"]);
  });

  it("renvoie TOUS les ex æquo plutôt que d'en choisir un", () => {
    const w = deriveWinners([e("marc", 92), e("lea", 92), e("sarah", 71)], "HIGHEST");
    expect(w).toHaveLength(2);
    expect(w).toContain("marc");
    expect(w).toContain("lea");
  });

  it("ne fait pas gagner quelqu'un sans score", () => {
    expect(
      deriveWinners([e("marc", 10), e("thibault", null)], "HIGHEST"),
    ).toEqual(["marc"]);
  });

  it("gère les scores négatifs", () => {
    expect(
      deriveWinners([e("marc", -5), e("lea", -12)], "HIGHEST"),
    ).toEqual(["marc"]);
  });

  it("gère le zéro comme un vrai score, pas comme une absence", () => {
    expect(deriveWinners([e("marc", 0), e("lea", -3)], "HIGHEST")).toEqual([
      "marc",
    ]);
  });
});

describe("deriveWinners — le moins de points gagne", () => {
  // Le cas du golf, celui qui empêchait de déduire le gagnant jusqu'ici.
  it("désigne le plus petit score", () => {
    expect(
      deriveWinners([e("marc", 92), e("lea", 88), e("sarah", 71)], "LOWEST"),
    ).toEqual(["sarah"]);
  });

  it("renvoie les ex æquo", () => {
    expect(deriveWinners([e("marc", 5), e("lea", 5)], "LOWEST")).toHaveLength(2);
  });
});

describe("deriveWinners — coopératif", () => {
  it("ne désigne personne quand la table a perdu", () => {
    expect(deriveWinners([e("marc", null), e("lea", null)], "COOP")).toEqual([]);
  });

  it("fait gagner tout le monde quand la table a gagné", () => {
    expect(
      deriveWinners([e("marc", null), e("lea", null)], "COOP", true),
    ).toEqual(["marc", "lea"]);
  });

  it("ignore les scores chiffrés — un coop se gagne ensemble", () => {
    expect(deriveWinners([e("marc", 40), e("lea", 10)], "COOP")).toEqual([]);
  });
});

describe("deriveWinners — cas limites", () => {
  it("ne désigne personne si aucun score n'est saisi", () => {
    expect(
      deriveWinners([e("marc", null), e("lea", null)], "HIGHEST"),
    ).toEqual([]);
  });

  it("tient sur une partie vide", () => {
    expect(deriveWinners([], "HIGHEST")).toEqual([]);
  });
});

describe("rankEntries", () => {
  it("classe du plus haut au plus bas", () => {
    const r = rankEntries([e("a", 10), e("b", 30), e("c", 20)], "HIGHEST");
    expect(r.map((x) => x.playerId)).toEqual(["b", "c", "a"]);
  });

  it("inverse pour un jeu au plus bas", () => {
    const r = rankEntries([e("a", 10), e("b", 30), e("c", 20)], "LOWEST");
    expect(r.map((x) => x.playerId)).toEqual(["a", "c", "b"]);
  });

  it("renvoie les sans-score en dernier dans les deux sens", () => {
    for (const dir of ["HIGHEST", "LOWEST"] as const) {
      const r = rankEntries([e("a", null), e("b", 30)], dir);
      expect(r[r.length - 1]!.playerId).toBe("a");
    }
  });

  it("ne modifie pas le tableau reçu", () => {
    const src = [e("a", 10), e("b", 30)];
    rankEntries(src, "HIGHEST");
    expect(src.map((x) => x.playerId)).toEqual(["a", "b"]);
  });
});

describe("resultSentence", () => {
  const noms = new Map([
    ["marc", "Marc"],
    ["lea", "Léa"],
    ["sarah", "Sarah"],
  ]);

  it("annonce un vainqueur avec ses points", () => {
    expect(resultSentence(["marc"], noms, 92, "HIGHEST")).toBe(
      "Marc l'emporte avec 92 points",
    );
  });

  it("annonce une égalité à deux", () => {
    expect(resultSentence(["marc", "lea"], noms, 92, "HIGHEST")).toBe(
      "Marc et Léa finissent à égalité avec 92 points",
    );
  });

  it("annonce une égalité à trois avec la bonne ponctuation", () => {
    expect(resultSentence(["marc", "lea", "sarah"], noms, 92, "HIGHEST")).toBe(
      "Marc, Léa et Sarah finissent à égalité avec 92 points",
    );
  });

  it("se passe des points quand il n'y en a pas", () => {
    expect(resultSentence(["marc"], noms, null, "HIGHEST")).toBe(
      "Marc l'emporte",
    );
  });

  it("dit le coopératif gagné et le coopératif perdu", () => {
    expect(resultSentence(["marc", "lea"], noms, null, "COOP")).toBe(
      "Vous avez battu le jeu, tous ensemble",
    );
    expect(resultSentence([], noms, null, "COOP")).toBe(
      "Le jeu a gagné cette fois",
    );
  });

  it("reste neutre quand personne ne gagne", () => {
    expect(resultSentence([], noms, null, "HIGHEST")).toBe(
      "Partie enregistrée",
    );
  });

  it("ignore un identifiant sans nom connu au lieu d'écrire undefined", () => {
    expect(resultSentence(["inconnu"], noms, 10, "HIGHEST")).toBe(
      "Partie enregistrée",
    );
  });
});
