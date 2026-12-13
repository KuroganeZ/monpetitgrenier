import { it, expect } from "vitest";
import { assessChoice } from "./night-choice";

const options = [
  { id: "a", game: { name: "A", minPlayers: 4, maxPlayers: 4 }, votes: [1,2] },
  { id: "b", game: { name: "B", minPlayers: 3, maxPlayers: 6 }, votes: [1] },
  { id: "c", game: { name: "C", minPlayers: 5, maxPlayers: 7 }, votes: [1,2,3] },
];
it("ne change pas le choix quand le groupe convient", () => {
  expect(assessChoice(options,"a",4,0)).toBeNull();
  expect(assessChoice(options,"a",0,0)).toBeNull();
  expect(assessChoice(options,null,4,1)).toBeNull();
});
it("privilégie une solution valable à quatre comme à cinq", () => {
  expect(assessChoice(options,"a",4,1)?.alternative).toBe("B");
  expect(assessChoice(options,"a",5,0)?.alternative).toBe("C");
  expect(options[0].id).toBe("a");
});
it("ne promet pas de solution à huit et signale les confirmations manquantes", () => {
  expect(assessChoice(options,"a",8,0)?.alternative).toBeNull();
  expect(assessChoice(options,"a",3,2)?.message).toContain("1 confirmation");
});
