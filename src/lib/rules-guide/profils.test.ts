// Gros guides asymétriques : catégorie de profils (`"profils": true`),
// origine des fiches (`"origine"`), et absence de plafonds. Le gros guide
// de test est le même fichier que celui importé par le test E2E
// (e2e/fixtures/guide-profils.json) : 12 thèmes, 12 camps, 3 modules,
// une synthèse et 25 profils.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import big from "../../../e2e/fixtures/guide-profils.json";
import { ORIGINE_MAX, rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";
import { formatGuideIssues } from "./import-errors";
import { ficheOrigins } from "./navigation";
import { searchGuide } from "./search";
import { guideTiles } from "./themes";

const parsed: RulesGuide = rulesGuideSchema.parse(big);
const cloneBig = () => structuredClone(big) as typeof big & Record<string, unknown>;

/** Les messages d'import, comme le formulaire les affiche. */
function errorsOf(data: unknown): string[] {
  const res = rulesGuideSchema.safeParse(data);
  expect(res.success).toBe(false);
  return formatGuideIssues(res.error!.issues, data);
}

describe("régression : un ancien guide s'importe à l'identique", () => {
  it("le guide d'exemple garde exactement ses catégories et ses fiches", () => {
    const res = rulesGuideSchema.safeParse(example);
    expect(res.success).toBe(true);
    // Aucun nouveau champ n'apparaît (ni profils, ni origine) : rien ne
    // change à l'affichage d'un guide qui ne s'en sert pas.
    for (const c of res.data!.categories) expect("profils" in c).toBe(false);
    for (const f of res.data!.fiches) expect("origine" in f).toBe(false);
    expect(res.data!.categories).toEqual(example.categories);
    expect(ficheOrigins(res.data!)).toEqual([]);
  });
});

describe("gros guide de profils", () => {
  it("s'importe : 12 thèmes, 12 camps, 3 modules, 26 fiches de profils", () => {
    const { themes, factions } = guideTiles(parsed);
    expect(parsed.modules).toHaveLength(3);
    expect(factions).toHaveLength(12);
    // 12 thèmes + la catégorie de profils, qui reste une tuile ordinaire.
    expect(themes).toHaveLength(13);
    const profils = themes.find((t) => t.id === "profils");
    expect(profils?.fiches).toBe(26);
    expect(parsed.categories.find((c) => c.id === "profils")?.profils).toBe(true);
  });

  it("garde l'origine telle quelle et la liste sans doublon", () => {
    expect(parsed.fiches.find((f) => f.id === "profil-nomad")?.origine).toBe("Prophecy of Kings");
    expect(ficheOrigins(parsed)).toEqual(["Codex", "Prophecy of Kings", "Jeu de base"]);
  });

  it("trouve une fiche par son origine", () => {
    const hits = searchGuide(parsed, "prophecy").map((r) => r.entry.id);
    expect(hits).toContain("profil-nomad");
    expect(hits).toContain("profil-argent-flight");
    expect(hits).not.toContain("profil-arborec");
    // Origine et titre ensemble.
    expect(searchGuide(parsed, "nomad prophecy").map((r) => r.entry.id)).toEqual(["profil-nomad"]);
  });
});

describe("erreurs des nouveaux champs", () => {
  it("refuse profils avec faction, avec un message clair", () => {
    const bad = cloneBig();
    const cat = bad.categories.find((c) => c.id === "camp-1")!;
    (cat as Record<string, unknown>).profils = true;
    const lines = errorsOf(bad);
    expect(lines.join("\n")).toContain("Catégorie « camp-1 » : « profils » et « faction » ne vont pas ensemble");
  });

  it(`refuse une origine de ${ORIGINE_MAX + 1} caractères`, () => {
    const bad = cloneBig();
    const fiche = bad.fiches.find((f) => f.id === "profil-nomad")!;
    fiche.origine = "x".repeat(ORIGINE_MAX + 1);
    const lines = errorsOf(bad);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("« profil-nomad »");
    expect(lines[0]).toContain(`« origine » trop long : ${ORIGINE_MAX + 1} caractères (${ORIGINE_MAX} au plus)`);
  });

  it(`accepte une origine de ${ORIGINE_MAX} caractères`, () => {
    const ok = cloneBig();
    ok.fiches.find((f) => f.id === "profil-nomad")!.origine = "x".repeat(ORIGINE_MAX);
    expect(rulesGuideSchema.safeParse(ok).success).toBe(true);
  });

  it("refuse profils non booléen", () => {
    const bad = cloneBig();
    (bad.categories.find((c) => c.id === "profils") as Record<string, unknown>).profils = "oui";
    const lines = errorsOf(bad);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("Catégorie « profils »");
    expect(lines[0]).toContain("« profils » doit être vrai/faux (trouvé : du texte)");
  });

  it("refuse une origine qui n'est pas du texte", () => {
    const bad = cloneBig();
    (bad.fiches.find((f) => f.id === "profil-nomad") as Record<string, unknown>).origine = 3;
    expect(errorsOf(bad)[0]).toContain("« origine » doit être du texte (trouvé : un nombre)");
  });
});
