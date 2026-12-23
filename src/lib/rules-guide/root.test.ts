import { expect, it } from "vitest";
import root from "../../../root-guide-donnees - Claude-v2.json";
import example from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideImportSchema } from "@/lib/validation/rules-guide";
import { queryWords, searchGuide } from "./search";
import { keepRuling } from "./root";
import { contextOptions, ficheMismatch, NO_CONTEXT, parseContext, serializeContext } from "./context";

const question = "Est-ce que la Canopée peut construire un perchoir dans la clairière du Donjon ?";
const guide = rulesGuideImportSchema.parse(root);

it.each([question, "perchoirs donjon", "Bâtir un perchoir au donjon", "poser perchoir donjon"])("deux articles pour %s", q => {
  expect(searchGuide(guide, q).slice(0, 2).map(r => r.entry.id)).toEqual(["marquise-principe", "canopee-decret-et-crise"]);
});

it("ne conclut pas sur le déplacement, une autre édition ou un passage manquant", () => {
  expect(keepRuling(guide, queryWords("déplacer perchoir donjon"), NO_CONTEXT)).toBeUndefined();
  expect(keepRuling(guide, queryWords("Peut-on placer le Donjon dans la clairière du Perchoir ?"), NO_CONTEXT)).toBeUndefined();
  expect(searchGuide(guide, "inexistantxyz")).toEqual([]);
  const other = structuredClone(guide);
  other.jeu.editionConnue = "Autre";
  expect(keepRuling(other, queryWords(question), NO_CONTEXT)).toBeUndefined();
  other.jeu.editionConnue = guide.jeu.editionConnue;
  other.fiches.find(f => f.id === "marquise-principe")!.detail = [];
  expect(keepRuling(other, queryWords(question), NO_CONTEXT)).toBeUndefined();
});

it("conserve un terme isolé ou non latin", () => {
  expect(queryWords("Est")).toEqual(["est"]);
  expect(queryWords("東京")).toEqual(["東京"]);
});

it("Arcs · simulation de configuration avec et sans Les Confins dévastés", () => {
  const arcs = rulesGuideImportSchema.parse(example);
  arcs.jeu.nom = "Arcs";
  arcs.jeu.modesDisponibles = ["standard", "campagne"];
  arcs.modules.push({ id: "confins", titre: "Les Confins dévastés" });
  arcs.categories.push({ id: "campagne", module: "confins", titre: "Campagne" });
  const campaign = { ...arcs.fiches[0], cat: "campagne", modes: ["campagne"] };
  arcs.fiches.unshift({ ...campaign, id: "campagne-test", titre: "Décret" });
  arcs.fiches[1].titre = "Décret";
  for (const [mode, modules, applicable] of [
    ["standard", [], false], ["campagne", [], false],
    ["standard", ["confins"], false], ["campagne", ["confins"], true],
  ] as const) {
    const ctx = parseContext(serializeContext({ mode, joueurs: null, modules: [...modules] }), contextOptions(arcs));
    expect(ficheMismatch(arcs, campaign, ctx).length === 0).toBe(applicable);
    expect(ficheMismatch(arcs, arcs.fiches[1], ctx)).toEqual([]);
    expect(searchGuide(arcs, "décret", ctx)[0].entry.id).toBe(applicable ? "campagne-test" : arcs.fiches[1].id);
  }
});
