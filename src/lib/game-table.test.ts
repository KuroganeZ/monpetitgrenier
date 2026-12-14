import { expect, it } from "vitest";
import { tablePicks, tableTime, type TableGame } from "./game-table";

const game: TableGame = {
  id: "a", name: "A", minPlayers: 4, maxPlayers: 4, durationMin: 30,
  durationMax: 60, setupMinutes: 5, explainMinutes: 10, rating: null,
  imageUrl: null, recent: false, unplayed: false,
};
const spare = { ...game, id: "b", name: "B", maxPlayers: 6 };

it("compte la mise en place, même si on connaît les règles", () => {
  expect(tablePicks([game],4,74,false)).toHaveLength(0);
  expect(tablePicks([game],4,75,false)).toHaveLength(1);
  expect(tablePicks([game],4,64,true)).toHaveLength(0);
  expect(tablePicks([game],4,65,true)).toHaveLength(1);
});
it("écarte le favori si un cinquième joueur arrive", () => {
  const games = [spare,game];
  expect(tablePicks(games,4,90,false,{a:3,b:1})[0].id).toBe("a");
  expect(tablePicks(games,5,90,false,{a:3,b:1})[0].id).toBe("b");
  expect(tablePicks(games,3,90,false)).toEqual([]);
  expect(games[0]).toBe(spare);
});
it("distingue données manquantes et zéros explicites", () => {
  expect(tableTime({...game, durationMax:null},false)).toEqual({minutes:45,complete:false});
  expect(tableTime({...game, setupMinutes:0, explainMinutes:0},false).complete).toBe(true);
  expect(tableTime({...game, explainMinutes:null},false).complete).toBe(false);
  expect(tableTime({...game, explainMinutes:null},true).complete).toBe(true);
});
it("privilégie une proposition sans vote à une boîte hors sélection", () => {
  expect(tablePicks([game,spare],4,90,false,{b:0})[0].id).toBe("b");
});
it("à votes égaux, favorise une durée vérifiable", () => {
  expect(tablePicks([{...game,setupMinutes:null},spare],4,90,false)[0].id).toBe("b");
});
