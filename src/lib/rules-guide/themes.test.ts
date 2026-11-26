// Sommaire en tuiles : couleurs, icônes, factions, règles clés.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";
import { GROUP_INFO, guideTiles, keyFiches, readableOn, themeSections } from "./themes";

const guide: RulesGuide = rulesGuideSchema.parse(example);
const withCategories = (categories: unknown[]) =>
  rulesGuideSchema.parse({ ...structuredClone(example), categories });

describe("readableOn", () => {
  it("écrit foncé sur fond clair, clair sur fond foncé", () => {
    expect(readableOn("#f3cd73")).toBe("#2a211b");
    expect(readableOn("#fffdf8")).toBe("#2a211b");
    expect(readableOn("#2a211b")).toBe("#fffdf8");
    expect(readableOn("#3a6ea5")).toBe("#fffdf8");
  });
});

describe("guideTiles", () => {
  it("fait une tuile par catégorie non vide, icône devinée d'après le titre", () => {
    const { themes, factions } = guideTiles(guide);
    expect(factions).toEqual([]);
    expect(themes.map((t) => [t.id, t.icon, t.fiches])).toEqual([
      ["bases", "regles", 2],
      ["actions", "actions", 1],
    ]);
    // Deux couleurs différentes de la palette, texte lisible.
    expect(themes[0].color).not.toEqual(themes[1].color);
  });

  it("devine les icônes courantes", () => {
    // Construit sans validation : seules catégories et fiches comptent ici.
    const cats = ["mise-en-place", "comprendre", "a", "b", "c", "d"];
    const g: RulesGuide = {
      ...guide,
      categories: [
        { id: "mise-en-place", titre: "Préparer la partie" },
        { id: "comprendre", titre: "But et déroulement" },
        { id: "a", titre: "Le combat" },
        { id: "b", titre: "Choix des factions" },
        { id: "c", titre: "Retour au calme" },
        { id: "d", titre: "Fin de partie et score" },
      ],
      fiches: cats.map((cat, i) => ({ ...guide.fiches[0], id: `f${i}`, cat })),
    };
    expect(guideTiles(g).themes.map((t) => t.icon)).toEqual([
      "mise-en-place",
      "but",
      "combat",
      "regles", // « des » n'est pas les dés, « Retour » n'est pas un tour
      "regles",
      "score",
    ]);
  });

  it("suit la couleur, l'icône et le statut de faction donnés par le JSON", () => {
    const g = withCategories([
      { id: "bases", module: "base", titre: "Notions de base", icone: "plateau" },
      { id: "actions", module: "base", titre: "Marquise", faction: true, couleur: "#d9772b" },
    ]);
    const { themes, factions } = guideTiles(g);
    expect(themes[0].icon).toBe("plateau");
    expect(factions).toHaveLength(1);
    expect(factions[0]).toMatchObject({
      id: "actions",
      icon: "faction",
      color: { bg: "#d9772b", fg: "#2a211b" },
    });
  });

  it("étiquette les catégories d'extension, pas celles du jeu de base", () => {
    const g = rulesGuideSchema.parse({
      ...structuredClone(example),
      modules: [
        { id: "base", titre: "Jeu de base" },
        { id: "riviere", titre: "Rivière" },
      ],
      categories: [
        { id: "bases", module: "base", titre: "Notions de base" },
        { id: "actions", module: "riviere", titre: "Lézards", faction: true },
      ],
    });
    const { themes, factions } = guideTiles(g);
    expect(themes[0].module).toBeNull();
    expect(factions[0].module).toBe("Rivière");
  });

  it("refuse une couleur ou une icône mal écrite", () => {
    const bad = (cat: Record<string, unknown>) =>
      rulesGuideSchema.safeParse({
        ...structuredClone(example),
        categories: [{ id: "bases", titre: "B", ...cat }, { id: "actions", titre: "A" }],
      }).success;
    expect(bad({ couleur: "rouge" })).toBe(false);
    expect(bad({ icone: "licorne" })).toBe(false);
    expect(bad({ couleur: "#A1b2C3", icone: "des", faction: true })).toBe(true);
  });
});

describe("grands thèmes (groupe)", () => {
  it("sans groupe : pas de sections, l'accueil reste une grille", () => {
    expect(themeSections(guideTiles(guide).themes)).toBeNull();
  });

  it("une section par groupe présent, dans l'ordre fixe, puis « Autres règles »", () => {
    const g = withCategories([
      { id: "bases", titre: "Notions", groupe: "fin-aides" },
      { id: "actions", titre: "Actions", groupe: "bases" },
    ]);
    const extra = rulesGuideSchema.parse({
      ...structuredClone(example),
      categories: [...g.categories, { id: "divers", titre: "Divers" }],
      fiches: [...structuredClone(example).fiches, { ...example.fiches[0], id: "divers-1", cat: "divers" }],
    });
    const sections = themeSections(guideTiles(extra).themes)!;
    expect(sections.map((s) => [s.groupe, s.label, s.tiles.map((t) => t.id)])).toEqual([
      ["bases", "Bases de la partie", ["actions"]],
      ["fin-aides", "Fin, aides et conseils", ["bases"]],
      [null, "Autres règles", ["divers"]],
    ]);
  });

  it("la couleur vient du groupe, même si `couleur` est donnée", () => {
    const g = withCategories([
      { id: "bases", titre: "Notions", groupe: "mecaniques", couleur: "#123456" },
      { id: "actions", titre: "Actions", groupe: "extensions" },
    ]);
    const [a, b] = guideTiles(g).themes;
    expect(a.color).toEqual({ bg: GROUP_INFO.mecaniques.bg, fg: "#fffdf8" });
    // Moutarde : texte foncé.
    expect(b.color).toEqual({ bg: "#f3cd73", fg: "#2a211b" });
  });

  it("ignore le groupe d'une faction : elle reste dans les camps", () => {
    const g = withCategories([
      { id: "bases", titre: "Notions", groupe: "bases" },
      { id: "actions", titre: "Marquise", faction: true, groupe: "roles", couleur: "#d9772b" },
    ]);
    const { themes, factions } = guideTiles(g);
    expect(factions[0]).toMatchObject({ groupe: null, color: { bg: "#d9772b" } });
    expect(themeSections(themes)!.map((s) => s.groupe)).toEqual(["bases"]);
  });
});

describe("keyFiches", () => {
  it("rend les fiches citées au moins deux fois, les plus citées d'abord", () => {
    // recolter : cité par but-du-jeu ([[recolter]]) et par la boucle.
    expect(keyFiches(guide)).toEqual([{ id: "recolter", titre: "Récolter" }]);
  });

  it("ne compte pas une fiche qui se cite elle-même", () => {
    const g = structuredClone(guide);
    g.boucle = [];
    g.fiches[1].liens = ["recolter"];
    expect(keyFiches(g)).toEqual([]);
  });
});
