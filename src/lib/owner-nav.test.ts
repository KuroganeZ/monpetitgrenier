import { expect, it } from "vitest";
import { currentSection, sections } from "./owner-nav";

it("conserve un seul repère sur les pages imbriquées", () => {
  for (const item of sections) {
    for (const root of item.roots) {
      expect(currentSection(root + "/exemple", false)).toBe(item.href);
      expect(currentSection(root + "/exemple", true)).toBe("mobile" in item ? item.href : "/more");
    }
  }
});
it("distingue l'accueil, la partie et les préfixes similaires", () => {
  expect(currentSection("/", true)).toBe("/");
  expect(currentSection("/parties/en-cours", false)).toBe("/parties/nouvelle");
  expect(currentSection("/amis-autres", true)).toBe("/more");
});
