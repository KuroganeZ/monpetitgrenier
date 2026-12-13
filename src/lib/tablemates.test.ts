import { expect, test } from "vitest";
import { comparePlayers, nameKey, tablemates } from "./tablemates";

function game(id: string, winners: string, players = "ab") {
  return {
    id, gameId: "jeu", name: "Test", playedAt: new Date(), outside: true,
    scores: [...players].map(playerId => ({
      playerId, won: winners.includes(playerId), score: playerId === "a" ? 0 : 10,
    })),
  };
}
const games = [game("1", "a"), game("2", "b"), game("3", "ab"), game("4", "c", "abc"),
  game("5", ""), game("6", "a", "ac")];

test("ne compare que les résultats des parties communes", () => {
  const { totals, shared } = comparePlayers(games, "a", "b");
  expect(totals).toEqual({ left: 1, right: 1, both: 1, other: 1, unknown: 1 });
  expect(shared.map(p => p.id)).toEqual(["1", "2", "3", "4", "5"]);
  expect(shared[0].a).toBe(0);
  expect(comparePlayers(games, "a", "a").shared).toEqual([]);
});
test("une victoire collective sans chiffres ne crée aucune rivalité", () => {
  const coop = game("7", "abc", "abc");
  expect(comparePlayers([{ ...coop, scores: coop.scores.map(s => ({ ...s, score: null })) }], "a", "c").totals.both).toBe(1);
});
test("compte les partenaires de table et conserve les jeux hors collection", () => {
  expect([...tablemates(games, "a")]).toEqual([["b", 5], ["c", 2]]);
});
test("recherche de prénom sans accents", () => {
  expect(nameKey(" Éloïse ")).toBe("eloise");
});
