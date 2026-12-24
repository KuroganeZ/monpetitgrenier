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

it.each([
  ["Quand deux joueurs atteignent 30 points en même temps, qui gagne ?", ["3.1"]],
  ["Je défends dans une clairière lapin, puis-je jouer une embuscade lapin ?", ["4.3.1"]],
  ["Le Culte des Lézards doit-il défausser les cartes oiseaux après le sacrifice ?", ["10.5.4","10.6.1"]],
  ["La base des Rebelles peut-elle cohabiter avec un jeton sympathie ?", ["8.2.5","8.4.1"]],
  ["Qui l’emporte si on arrive ensemble à 30 PV ?", ["3.1"]],
  ["embuscdae lapin en défense", ["4.3.1"]],
  ["les lézards gardent la carte oiseau après un sacrifce ?", ["10.5.4","10.6.1"]],
  ["un jeton de sympatihie avec la base de l’Alliance ?", ["8.2.5","8.4.1"]],
] as const)("retrouve les articles sans générer de réponse · %s", (query, articles) => {
  const first = searchGuide(guide, query)[0];
  expect(first.confident).toBe(true);
  expect(first.passages?.map(p => p.article)).toEqual(articles);
  expect(first.passages?.every(p => p.source?.includes("2023"))).toBe(true);
});

it("ne prête pas les articles de 2023 à une réédition ou à une source absente", () => {
  const other = structuredClone(guide);
  other.jeu.editionConnue = "Réédition";
  const query = "Qui gagne quand les joueurs arrivent ensemble à 30 PV ?";
  expect(searchGuide(other, query)[0].passages?.[0].article).toBeUndefined();
  expect(searchGuide(other, query)[0].confident).toBe(false);
  other.jeu.editionConnue = guide.jeu.editionConnue;
  other.sources = [];
  expect(searchGuide(other, query)[0].confident).toBe(false);
  expect(searchGuide(guide, "embuscade")).toHaveLength(5);
  expect(searchGuide(guide, "perchoir donjnon")[0].ruling).toHaveLength(2);
});

it.each(["Puis-je me déplacer vers une clairière que je ne contrôle pas ?", "comment se déplacer", "déplacer mes guerriers", "déplacement"])("priorité au trajet commun et à sa condition · %s", q => {
  const first = searchGuide(guide, q)[0];
  expect(first.entry.id).toBe("deplacement");
  expect(first.confident).toBe(true);
  expect(first.passages?.map(p => p.text).join(" ")).toMatch(/adjacente.*contrôler/);
});

it("respecte une spécialisation explicitement demandée", () => {
  expect(searchGuide(guide, "Comment se déplace le Vagabond ?")[0].entry.id).toBe("vagabond-principe");
});

it.each(["Combien de cartes maximum à la fin de mon tour ?", "limite de 5 cartes", "Dois-je défausser si j’ai plus de 5 cartes ?", "Puis-je garder plus de cinq cartes en main ?"])("ne généralise pas une limite de faction · %s", q => {
  const first = searchGuide(guide, q)[0];
  expect(first.passages?.[0].scope).toBeTruthy();
  expect(first.passages?.[0].text).toMatch(/défauss.*5 cartes/i);
  expect(first.confident).toBe(false);
});

it("résout une faute sur un synonyme et laisse une condition inconnue en suspens", () => {
  expect(searchGuide(guide, "gagnier partie")[0].entry.id).toBe("victoire-30-pv");
  expect(searchGuide(guide, "Comment se déplacer en hélicoptère ?")[0].confident).toBe(false);
});
