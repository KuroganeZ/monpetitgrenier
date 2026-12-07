// Format v2 du guide des règles : rétrocompatibilité v1, nouveaux champs,
// nouveaux blocs, contrôles croisés, et logique de la barre de contexte.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import profils from "../../../e2e/fixtures/guide-profils.json";
import v2 from "../../../e2e/fixtures/guide-v2.json";
import {
  blockTexts,
  rulesGuideImportSchema,
  rulesGuideSchema,
  type RulesGuide,
} from "@/lib/validation/rules-guide";
import {
  blockMismatch,
  categoryFit,
  contextOptions,
  ficheMismatch,
  ficheRequirement,
  hasContextFilters,
  NO_CONTEXT,
  parseContext,
  parsePlayerRange,
  serializeContext,
} from "./context";
import { compareCandidates, compareGroups, pickPair } from "./compare";
import { blocksToCards } from "./path";
import { searchGuide } from "./search";

/** Copie modifiable, sans typage : les tests y glissent des valeurs fausses. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const clone = (x: unknown): any => JSON.parse(JSON.stringify(x));
const parse = (x: unknown) => rulesGuideSchema.parse(x);
const issues = (x: unknown) => {
  const r = rulesGuideImportSchema.safeParse(x);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("rétrocompatibilité v1", () => {
  it.each([
    ["guide-exemple", example],
    ["guide-profils", profils],
  ])("%s (formatVersion 1) passe toujours, à l'import comme en base", (_, guide) => {
    expect((guide as { formatVersion: string }).formatVersion).toBe("1");
    expect(issues(guide)).toEqual([]);
    const g = parse(guide);
    // Les valeurs par défaut v2 ne changent rien au contenu v1.
    expect(g.fiches.every((f) => f.spoiler === false)).toBe(true);
    expect(g.fiches.every((f) => f.joueurs === undefined && f.modes === undefined)).toBe(true);
  });

  it("un guide sans formatVersion reste accepté", () => {
    const g = clone(example) as Record<string, unknown>;
    delete g.formatVersion;
    expect(issues(g)).toEqual([]);
  });
});

describe("format v2", () => {
  it("le guide d'essai v2 passe", () => {
    expect(issues(v2)).toEqual([]);
    const g = parse(v2);
    expect(g.jeu.mecaniqueSignature).toBe("amarrer");
    expect(g.jeu.aNePasConfondre).toHaveLength(1);
    expect(g.jeu.bienDemarrer?.premiersTours).toHaveLength(2);
    expect(g.fiches.find((f) => f.id === "kraken")?.spoiler).toBe(true);
  });

  it("une version inconnue est refusée à l'import, mais pas en base", () => {
    const g = clone(v2);
    g.formatVersion = "4";
    expect(issues(g).join()).toMatch(/Version de format inconnue « 4 »/);
    expect(rulesGuideSchema.safeParse(g).success).toBe(true);
  });

  it("refuse une mécanique signature qui n'existe pas", () => {
    const g = clone(v2);
    g.jeu.mecaniqueSignature = "inconnue";
    expect(issues(g).join()).toMatch(/Mécanique signature : fiche introuvable « inconnue »/);
  });

  it("contrôle les liens [[id]] de « À ne pas confondre » et de « Bien démarrer »", () => {
    const g = clone(v2);
    g.jeu.aNePasConfondre[0].explication = "Voir [[nulle-part]].";
    g.jeu.bienDemarrer.piegeDebutant = "Oublier [[absente]].";
    const msg = issues(g).join("\n");
    expect(msg).toMatch(/À ne pas confondre .* fiche liée introuvable « nulle-part »/);
    expect(msg).toMatch(/Bien démarrer : fiche liée introuvable « absente »/);
  });

  it("refuse un mode absent de jeu.modesDisponibles (fiche et bloc)", () => {
    const g = clone(v2);
    g.fiches[0].modes = ["coop"];
    g.fiches[1].essentiel[0].modes = ["campagne"];
    const msg = issues(g).join("\n");
    expect(msg).toMatch(/Fiche « maree » : mode « coop » absent/);
    expect(msg).toMatch(/Fiche « amarrer » : mode « campagne » absent/);
  });

  it("refuse un nombre de joueurs qui n'est pas un entier positif", () => {
    const g = clone(v2);
    g.fiches[0].joueurs = [0];
    expect(issues(g).length).toBeGreaterThan(0);
    g.fiches[0].joueurs = ["2"];
    expect(issues(g).length).toBeGreaterThan(0);
  });

  it("refuse un arbre sans branche et une iconographie incomplète", () => {
    const g = clone(v2);
    g.fiches[1].detail[0].branches = [];
    expect(issues(g).length).toBeGreaterThan(0);
    const h = clone(v2);
    delete (h.fiches[2].essentiel[0].items[0] as Record<string, unknown>).effet;
    expect(issues(h).length).toBeGreaterThan(0);
  });

  it("les textes des nouveaux blocs sont cherchables, liens compris", () => {
    const g = parse(v2);
    const symboles = g.fiches.find((f) => f.id === "symboles")!;
    expect(blockTexts(symboles.essentiel[0])).toContain("Ancre");
    expect(searchGuide(g, "ancre")[0]?.entry.id).toBe("symboles");
    // Un mot présent seulement dans l'arbre (détail) trouve la fiche.
    expect(searchGuide(g, "occupant")[0]?.entry.id).toBe("amarrer");
  });

  it("le chemin de Griotte fait une carte lisible des nouveaux blocs", () => {
    const g = parse(v2);
    const fiche = { id: "x", titre: "X", position: 1, count: 1 };
    const amarrer = g.fiches.find((f) => f.id === "amarrer")!;
    const [arbre] = blocksToCards([amarrer.detail[0]], fiche);
    expect(arbre).toMatchObject({ kind: "tableau", head: ["Le quai visé est occupé", "Alors"] });
    const [icones] = blocksToCards(g.fiches.find((f) => f.id === "symboles")!.essentiel, fiche);
    expect(icones).toMatchObject({ kind: "tableau", head: ["Symbole", "Nom", "Effet"] });
  });
});

describe("décompte des points (feuille de score)", () => {
  it("accepte une liste de catégories, refuse un doublon ou une liste vide", () => {
    expect(parse(v2).jeu.decompte?.map((d) => d.id)).toEqual(["navires", "contrats", "pieces"]);
    const doublon = clone(v2);
    doublon.jeu.decompte.push({ id: "pieces", nom: "Encore" });
    const r = rulesGuideImportSchema.safeParse(doublon);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Catégorie de décompte en double : « pieces »");
    const vide = clone(v2);
    vide.jeu.decompte = [];
    expect(rulesGuideImportSchema.safeParse(vide).success).toBe(false);
  });
});

describe("barre de contexte", () => {
  const g = parse(v2) as RulesGuide;
  const options = contextOptions(g);

  it("lit les nombres de joueurs annoncés", () => {
    expect(parsePlayerRange("2 à 4")).toEqual([2, 3, 4]);
    expect(parsePlayerRange("1-5 joueurs")).toEqual([1, 2, 3, 4, 5]);
    expect(parsePlayerRange("3")).toEqual([3]);
    expect(parsePlayerRange("non déterminé")).toEqual([]);
  });

  it("propose joueurs, modes et modules hors jeu de base", () => {
    expect(options).toEqual({
      joueurs: [1, 2, 3, 4],
      modes: ["competitif", "solo"],
      modules: [{ id: "haute-mer", titre: "Haute Mer" }],
    });
    expect(hasContextFilters(g)).toBe(true);
    // Un guide v1 à un seul module n'a rien à filtrer.
    expect(hasContextFilters(parse(example))).toBe(false);
  });

  it("ignore un cookie invalide ou étranger au guide", () => {
    expect(parseContext(undefined, options)).toEqual(NO_CONTEXT);
    expect(parseContext("{pas du json", options)).toEqual(NO_CONTEXT);
    expect(parseContext(JSON.stringify({ joueurs: 9, mode: "coop", modules: ["x"] }), options)).toEqual({
      joueurs: null,
      mode: null,
      modules: [],
    });
    const ctx = { joueurs: 3, mode: "solo", modules: ["haute-mer"] };
    expect(parseContext(serializeContext(ctx), options)).toEqual(ctx);
  });

  it("atténue une fiche hors de la partie, et dit pourquoi", () => {
    const duel = g.fiches.find((f) => f.id === "duel-solo")!;
    const kraken = g.fiches.find((f) => f.id === "kraken")!;
    const ctx = { joueurs: 3, mode: "competitif", modules: [] };
    expect(ficheMismatch(g, duel, ctx)).toEqual(["à 3 joueurs", "en mode Compétitif"]);
    expect(ficheMismatch(g, kraken, ctx)).toEqual(["sans le module Haute Mer"]);
    // Sans contexte, tout s'applique.
    expect(ficheMismatch(g, duel, NO_CONTEXT)).toEqual([]);
    // Une fiche sans filtre s'applique toujours.
    expect(ficheMismatch(g, g.fiches[0], ctx)).toEqual([]);
  });

  it("dit ce qu'il faudrait pour qu'une fiche s'applique", () => {
    const duel = g.fiches.find((f) => f.id === "duel-solo")!;
    const kraken = g.fiches.find((f) => f.id === "kraken")!;
    const ctx = { joueurs: 2, mode: "competitif", modules: [] };
    expect(ficheRequirement(g, duel, ctx)).toBe("seulement à 1 joueur, en Solo");
    expect(ficheRequirement(g, kraken, ctx)).toBe("module Haute Mer non sorti");
    expect(ficheRequirement(g, duel, NO_CONTEXT)).toBeNull();
    const plusieurs = { ...duel, joueurs: [3, 4], modes: undefined };
    expect(ficheRequirement(g, plusieurs, ctx)).toBe("seulement à 3 ou 4 joueurs");
    const suite = { ...duel, joueurs: [2, 3, 4], modes: undefined };
    expect(ficheRequirement(g, suite, { ...ctx, joueurs: 5 })).toBe("seulement de 2 à 4 joueurs");
  });

  it("compte les fiches d'un thème qui concernent la partie", () => {
    const ctx = { joueurs: 2, mode: "competitif", modules: [] };
    // Actions : 3 fiches, dont le duel solo.
    expect(categoryFit(g, "actions", ctx)).toEqual({ total: 3, fit: 2, reason: null });
    // Haute Mer : tout le thème est hors partie, pour la même raison.
    expect(categoryFit(g, "haute-mer", ctx)).toEqual({
      total: 1,
      fit: 0,
      reason: "module Haute Mer non sorti",
    });
    // Sans partie décrite : rien à compter.
    expect(categoryFit(g, "actions", NO_CONTEXT)).toBeNull();
  });

  it("atténue un bloc hors de la partie", () => {
    const amarrer = g.fiches.find((f) => f.id === "amarrer")!;
    expect(blockMismatch(amarrer.essentiel[1], { ...NO_CONTEXT, joueurs: 2 })).toEqual(["à 2 joueurs"]);
    expect(blockMismatch(amarrer.essentiel[1], { ...NO_CONTEXT, joueurs: 4 })).toEqual([]);
  });
});

describe("comparer deux rôles", () => {
  const g = parse(v2) as RulesGuide;

  it("propose les factions (leur première fiche) et chaque famille de profils", () => {
    expect(compareGroups(g)).toEqual([
      { id: "factions", titre: "Les factions" },
      { id: "capitaines", titre: "Capitaines" },
    ]);
    expect(compareCandidates(g, "factions").map((c) => c.id)).toEqual([
      "corail-presentation",
      "ecume-presentation",
    ]);
    // La synthèse d'une famille de profils ne se compare pas.
    expect(compareCandidates(g, "capitaines").map((c) => c.id)).toEqual([
      "capitaine-ardent",
      "capitaine-brume",
    ]);
    expect(compareCandidates(g, "inconnue")).toEqual([]);
  });

  it("choisit deux rôles différents, même si la demande est incomplète", () => {
    const c = compareCandidates(g, "capitaines");
    expect(pickPair(c, "", "")?.map((x) => x.id)).toEqual(["capitaine-ardent", "capitaine-brume"]);
    expect(pickPair(c, "capitaine-brume", "capitaine-brume")?.map((x) => x.id)).toEqual([
      "capitaine-brume",
      "capitaine-ardent",
    ]);
    expect(pickPair(c.slice(0, 1), "", "")).toBeNull();
  });
});
