// Erreurs d'import du guide des règles : traduites, nommées, regroupées.
// Et la seconde forme des points à vérifier (sujet / probleme / impact).

import { describe, expect, it } from "vitest";
import example from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideSchema } from "@/lib/validation/rules-guide";
import { formatGuideIssues } from "./import-errors";

const clone = () => structuredClone(example) as Record<string, unknown> & typeof example;

function errorsOf(data: unknown): string[] {
  const res = rulesGuideSchema.safeParse(data);
  expect(res.success).toBe(false);
  return formatGuideIssues(res.error!.issues, data);
}

describe("points à vérifier", () => {
  it("accepte la forme sujet / probleme / impact / sources", () => {
    const g = clone();
    g.fiches[1].pv = []; // renvoyait au point « pv-doree » remplacé ici
    (g as Record<string, unknown>).pointsAVerifier = [
      { sujet: "Factions absentes", probleme: "Non couvertes.", impact: "Partie incomplète.", fiches: ["recolter"], sources: ["livret"] },
    ];
    const parsed = rulesGuideSchema.parse(g);
    expect(parsed.pointsAVerifier[0]).toMatchObject({
      id: "pv-1",
      titre: "Factions absentes",
      texte: "Non couvertes.",
      impact: "Partie incomplète.",
      sources: ["livret"],
    });
  });

  it("refuse une source inconnue dans un point à vérifier", () => {
    const g = clone();
    g.fiches[1].pv = [];
    (g as Record<string, unknown>).pointsAVerifier = [
      { sujet: "X", probleme: "Y", sources: ["fantome"] },
    ];
    expect(errorsOf(g).join()).toContain("source introuvable « fantome »");
  });
});

describe("formatGuideIssues", () => {
  it("regroupe un champ manquant répété et montre les champs trouvés", () => {
    const g = clone();
    (g as Record<string, unknown>).pointsAVerifier = [
      { subject: "a", problem: "b" },
      { subject: "c", problem: "d" },
    ];
    const lines = errorsOf(g);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("Les 2 éléments de « pointsAVerifier »");
    expect(lines[0]).toContain("« titre », « texte »");
    expect(lines[0]).toContain("Champs trouvés dans le fichier : subject, problem");
  });

  it("nomme la fiche et traduit le problème", () => {
    const g = clone();
    (g.fiches[0].essentiel as unknown[]) = [{ t: "html", x: "a" }];
    (g.fiches[1] as Record<string, unknown>).titre = 3;
    (g as Record<string, unknown>).statut = "fini";
    const text = errorsOf(g).join("\n");
    expect(text).toContain("Fiche « but-du-jeu » (n° 1) › essentiel › bloc n° 1 : type de bloc inconnu « html »");
    expect(text).toContain("Fiche « recolter » (n° 2) : « titre » doit être du texte (trouvé : un nombre)");
    expect(text).toContain("En-tête du fichier : « statut » doit valoir « brouillon » ou « valide » (trouvé : « fini »)");
  });

  it("garde les messages des références croisées et borne la liste", () => {
    const g = clone();
    g.fiches[0].liens = ["a", "b", "c"];
    const lines = formatGuideIssues(rulesGuideSchema.safeParse(g).error!.issues, g, 2);
    expect(lines[0]).toBe("Fiche « but-du-jeu » : fiche liée introuvable « a »");
    expect(lines.at(-1)).toBe("… et 1 autre problème.");
  });
});
