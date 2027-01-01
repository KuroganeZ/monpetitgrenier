import {describe,it,expect} from "vitest";
import {safeSearchMatches} from "./safe-search";
describe("safe projected phrase search",()=>{
 it("a fate letter C does not match choisi or correspondant",()=>{
  expect(safeSearchMatches("Prendre le paquet Destin correspondant","Destin C")).toBe(false);
  expect(safeSearchMatches("Destin choisi","destin c")).toBe(false);
  expect(safeSearchMatches("Destin C","destin c")).toBe(true);
 });
 it("accents, nonbreaking punctuation and partial useful words",()=>{
  expect(safeSearchMatches("Préparer les joueurs","prepa les jou")).toBe(true);
  expect(safeSearchMatches("Acte III : objectif final","objectif final")).toBe(true);
  expect(safeSearchMatches("Acte II : objectif final","acte iii")).toBe(false);
  expect(safeSearchMatches("Acte III : objectif final","acte ii")).toBe(false);
  expect(safeSearchMatches("10 Pouvoir","1 pouvoir")).toBe(false);
  expect(safeSearchMatches("Aucune règle","!")).toBe(false);
 });
});
