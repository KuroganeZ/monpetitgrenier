import { expect, it } from "vitest";
import { contextLinks, currentSection, menuSection, sections } from "./owner-nav";

it("conserve quatre destinations et regroupe le menu à part", () => {
  expect(sections.map(s => s.label)).toEqual(["Ludothèque", "Jouer", "Griotte", "Journal"]);
  expect(menuSection.label).toBe("Menu");
  for (const item of sections) {
    for (const root of item.roots) {
      expect(currentSection(root + "/exemple")).toBe(item.href);
    }
    for (const link of contextLinks[item.href]) {
      expect(currentSection(link.href.split(/[?#]/)[0])).toBe(item.href);
    }
  }
  for (const link of contextLinks[menuSection.href]) {
    expect(currentSection(link.href.split(/[?#]/)[0])).toBe(menuSection.href);
  }
});
it("distingue la fiche de la consultation d'un guide, et les préfixes similaires", () => {
  expect(currentSection("/")).toBe("/");
  expect(currentSection("/library/new/bgg")).toBe("/");
  expect(currentSection("/library/abc/edit")).toBe("/");
  expect(currentSection("/library/abc/guide/fiche/x")).toBe("/griotte");
  expect(currentSection("/library/abc/bot")).toBe("/griotte");
  expect(currentSection("/library/abc/livrets")).toBe("/griotte");
  expect(currentSection("/library/abc/guide-autre")).toBe("/");
  expect(currentSection("/parties/en-cours")).toBe("/jouer");
  expect(currentSection("/nights/abc/bilan")).toBe("/jouer");
  expect(currentSection("/tonight")).toBe("/jouer");
  expect(currentSection("/", "ce-soir")).toBe("/jouer");
  expect(currentSection("/library", "ce-soir")).toBe("/jouer");
  expect(currentSection("/oublies")).toBe("/");
  expect(currentSection("/", "oublies")).toBe("/");
  expect(currentSection("/settings", "ce-soir")).toBe("/more");
  expect(currentSection("/amis-autres")).toBe("/more");
});
