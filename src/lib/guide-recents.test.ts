import { expect, it } from "vitest";
import { guideIdFromPath, parseGuideRecents, recentAvailableGuides, rememberGuide } from "./guide-recents";

it("ne mémorise que les lectures de guide propriétaire et les liens profonds", () => {
  expect(guideIdFromPath("/library/a/guide")).toBe("a");
  expect(guideIdFromPath("/library/a/guide/fiche/b")).toBe("a");
  expect(guideIdFromPath("/g/code/regles")).toBeNull();
  expect(guideIdFromPath("/library/new/guide")).toBeNull();
  expect(guideIdFromPath("/library/a")).toBeNull();
  expect(guideIdFromPath("/library/a/guide/importer")).toBeNull();
});
it("tolère un stockage abîmé et ne propose pas un jeu sorti du catalogue", () => {
  expect(parseGuideRecents("{")).toEqual([]);
  expect(parseGuideRecents('["a", null, 2, "a", "b", ""]')).toEqual(["a", "b"]);
  expect(rememberGuide("b", ["a", "b"])).toEqual(["b", "a"]);
  expect(rememberGuide("0", ["1","2","3","4","5","6","7","8"])).toHaveLength(8);
  expect(recentAvailableGuides([{ id: "a" }, { id: "b" }], ["x", "b", "a"])).toEqual([{ id: "b" }, { id: "a" }]);
});
