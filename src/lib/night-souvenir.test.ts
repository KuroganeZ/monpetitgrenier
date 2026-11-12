import { describe, expect, it } from "vitest";
import { buildSouvenir, souvenirFootline } from "./night-souvenir";

const game = (name: string, wasPlayed: boolean, winnerName: string | null = null) => ({
  gameName: name,
  wasPlayed,
  winnerName,
  scores: [] as { name: string; score: number }[],
  rating: null,
  playNote: null,
  cover: null,
});

describe("buildSouvenir", () => {
  it("n'a rien à raconter sans jeu joué", () => {
    expect(buildSouvenir([game("Root", false)], ["Léa"])).toBeNull();
  });

  it("ne garde que les jeux joués, avec leur phrase", () => {
    const s = buildSouvenir([game("Root", true, "Léa"), game("Arcs", false)], ["Léa"]);
    expect(s?.games).toEqual([{ name: "Root", cover: null, sentence: "Léa l'emporte" }]);
    expect(s?.moreGames).toBe(0);
  });

  it("limite les jeux affichés et compte le reste", () => {
    const s = buildSouvenir(
      ["A", "B", "C", "D", "E", "F"].map((n) => game(n, true)),
      [],
    );
    expect(s?.games).toHaveLength(4);
    expect(s?.moreGames).toBe(2);
    expect(s?.totalGames).toBe(6);
  });

  it("dédoublonne les présents et limite les dés affichés", () => {
    const names = ["Léa", "léa ", "Max", "Ana", "Jo", "Inès", "Émile", "Sam", "Tom", "Zoé"];
    const s = buildSouvenir([game("Root", true)], names);
    expect(s?.people).toEqual(["Léa", "Max", "Ana", "Jo", "Inès", "Émile", "Sam", "Tom"]);
    expect(s?.morePeople).toBe(1);
    expect(s?.totalPeople).toBe(9);
  });
});

describe("souvenirFootline", () => {
  it("accorde jeux et joueurs", () => {
    expect(souvenirFootline({ totalGames: 1, totalPeople: 1 })).toBe("1 jeu · 1 joueur");
    expect(souvenirFootline({ totalGames: 3, totalPeople: 6 })).toBe("3 jeux · 6 joueurs");
    expect(souvenirFootline({ totalGames: 2, totalPeople: 0 })).toBe("2 jeux");
  });
});
