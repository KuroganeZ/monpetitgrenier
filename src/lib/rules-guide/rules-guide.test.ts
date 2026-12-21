// Guide des règles : schéma, références croisées, texte en ligne,
// recherche et navigation. Le guide d'exemple est le même fichier que
// celui importé par le test E2E.

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import {
  findBrokenReferences,
  incompleteCoverage,
  rulesGuideSchema,
  type RulesGuide,
} from "@/lib/validation/rules-guide";
import { parseInline, plainText } from "./inline";
import { fold, searchGuide } from "./search";
import { discoveryPosition, findSetupFiche, themesByModule } from "./navigation";

const guide: RulesGuide = rulesGuideSchema.parse(example);
const clone = () => structuredClone(example) as Record<string, unknown> & typeof example;

describe("rulesGuideSchema", () => {
  it("valide le guide d'exemple et conserve les champs inconnus (quiz)", () => {
    expect(guide.fiches).toHaveLength(3);
    expect((guide as Record<string, unknown>).quiz).toBeDefined();
  });

  it("refuse un lien [[id]] vers une fiche inexistante", () => {
    const bad = clone();
    bad.fiches[0].essentiel = [{ t: "p", x: "Voir [[nulle-part]]." }];
    const res = rulesGuideSchema.safeParse(bad);
    expect(res.success).toBe(false);
    expect(res.error?.issues.map((i) => i.message).join()).toContain("nulle-part");
  });

  it("refuse une source, une catégorie ou un parcours cassés", () => {
    const bad = clone();
    bad.fiches[0].refs = [{ doc: "inconnu", section: "x", pages: [1] }];
    bad.fiches[1].cat = "zzz";
    bad.parcoursDecouverte[0].fiches = ["fantome"];
    const issues = findBrokenReferences(rulesGuideSchema.safeParse(clone()).data!);
    expect(issues).toEqual([]);
    const res = rulesGuideSchema.safeParse(bad);
    const msg = res.error?.issues.map((i) => i.message).join("\n") ?? "";
    expect(msg).toContain("inconnu");
    expect(msg).toContain("zzz");
    expect(msg).toContain("fantome");
  });

  it("refuse les identifiants en double et un type de bloc inconnu", () => {
    const dup = clone();
    dup.fiches[2].id = "recolter";
    expect(rulesGuideSchema.safeParse(dup).success).toBe(false);

    const block = clone();
    (block.fiches[0].essentiel as unknown[]) = [{ t: "html", x: "<b>x</b>" }];
    expect(rulesGuideSchema.safeParse(block).success).toBe(false);
  });

  it("exige un essentiel non vide", () => {
    const bad = clone();
    bad.fiches[0].essentiel = [];
    expect(rulesGuideSchema.safeParse(bad).success).toBe(false);
  });

  it("liste la couverture incomplète", () => {
    expect(incompleteCoverage(guide).map((c) => c.sujet)).toEqual(["Variante solo"]);
  });

  it("valide une introduction pédagogique et refuse les références ou réponses invalides", () => {
    const intro = {
      titre: "Le but", objectif: "Gagner", principe: "Récolter", fiche: guide.fiches[0].id,
      exemple: { titre: "Exemple", texte: "Prends une pomme", fiche: guide.fiches[1].id },
      decision: { question: "Que choisir ?", fiche: guide.fiches[1].id, choix: [
        { texte: "Récolter", correct: true, explication: "Oui" },
        { texte: "Attendre", correct: false, explication: "Essaie encore" },
      ] },
    };
    expect(rulesGuideSchema.safeParse({ ...guide, jeu: { ...guide.jeu, introduction: intro } }).success).toBe(true);
    expect(rulesGuideSchema.safeParse({ ...guide, jeu: { ...guide.jeu, introduction: { ...intro, fiche: "introuvable" } } }).success).toBe(false);
    intro.decision.choix[1].correct = true;
    expect(rulesGuideSchema.safeParse({ ...guide, jeu: { ...guide.jeu, introduction: intro } }).success).toBe(false);
  });
});

describe("parseInline", () => {
  it("découpe gras et liens, y compris un lien dans du gras", () => {
    expect(parseInline("a **b [[x|lien]]** c")).toEqual([
      { kind: "text", text: "a ", bold: false },
      { kind: "text", text: "b ", bold: true },
      { kind: "link", id: "x", label: "lien", bold: true },
      { kind: "text", text: " c", bold: false },
    ]);
  });

  it("laisse le HTML en texte brut (jamais interprété)", () => {
    expect(parseInline("<script>x</script>")).toEqual([
      { kind: "text", text: "<script>x</script>", bold: false },
    ]);
  });

  it("plainText remplace un lien sans libellé par le titre de la fiche", () => {
    expect(plainText("voir [[a]]", () => "Titre A")).toBe("voir Titre A");
  });
});

describe("searchGuide", () => {
  it("ignore accents et casse", () => {
    expect(fold("Récolter")).toBe("recolter");
    expect(searchGuide(guide, "RECOLTER")[0].entry.id).toBe("recolter");
  });

  it("trouve un terme présent seulement dans le détail, et le signale", () => {
    const [hit] = searchGuide(guide, "panier percé");
    expect(hit.entry.id).toBe("recolter");
    expect(hit.detailOnly).toBe(true);
    expect(hit.snippet.some((p) => p.hit && fold(p.text) === "panier")).toBe(true);
  });

  it("tolère le pluriel et exige tous les mots", () => {
    expect(searchGuide(guide, "étoiles").length).toBeGreaterThan(0);
    expect(searchGuide(guide, "pommes licorne")).toEqual([]);
  });

  it("cherche aussi dans le lexique", () => {
    expect(searchGuide(guide, "réserve commune")[0].entry.kind).toBe("lexique");
  });
});

describe("navigation", () => {
  it("donne la position dans le parcours et les voisins", () => {
    expect(discoveryPosition(guide, "recolter")).toEqual({
      moduleId: "base",
      index: 1,
      total: 3,
      prev: "but-du-jeu",
      next: "fin-de-partie",
    });
  });

  it("groupe les fiches par module puis catégorie", () => {
    const [group] = themesByModule(guide);
    expect(group.categories.map((c) => c.fiches.length)).toEqual([2, 1]);
  });

  it("trouve la fiche de mise en place par sa catégorie, puis par son titre", () => {
    const g = rulesGuideSchema.parse({
      ...clone(),
      categories: [
        { id: "bases", module: "base", titre: "Notions de base" },
        { id: "actions", module: "base", titre: "Actions" },
        { id: "mise-en-place", module: "base", titre: "Mise en place" },
      ],
      fiches: [...clone().fiches, { id: "setup-plateau", titre: "Le plateau", cat: "mise-en-place", essentiel: [{ t: "p", x: "x" }] }],
    });
    expect(findSetupFiche(g)?.id).toBe("setup-plateau");

    const byTitle = clone();
    byTitle.fiches[2].titre = "Mise en place";
    expect(findSetupFiche(rulesGuideSchema.parse(byTitle))?.id).toBe("fin-de-partie");
    expect(findSetupFiche(guide)).toBeNull();
  });
});
