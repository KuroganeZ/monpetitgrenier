import { expect, test } from "vitest";
import { shortcuts } from "./lookup";

const items = ["Fin de l’été", "Été indien", "Été", "L'œil"].map(title => ({ title, href: title, label: "Fiche" }));
test("titres normalisés et ordre de pertinence", () => {
  expect(shortcuts(items, "ETE")).toEqual([items[2], items[1], items[0]]);
  expect(shortcuts(items, "ete fin")).toEqual([items[0]]);
  expect(shortcuts(items, "l'oeil")).toEqual([items[3]]);
});
test("priorité à la partie et liste courte", () => {
  expect(shortcuts([{ ...items[2], outside: true }, items[0]], "été")[0]).toBe(items[0]);
  expect(shortcuts([...items, ...items], "été")).toHaveLength(5);
  expect(shortcuts(items, "  ?  ")).toEqual([]);
});
