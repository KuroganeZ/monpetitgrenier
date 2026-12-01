// Les pages d'un guide gardées pour le hors ligne : toutes celles qu'on
// ouvre à la table, dans l'ordre d'utilité, sans doublon ni dépassement.

import { describe, expect, it } from "vitest";
import v2 from "../../../e2e/fixtures/guide-v2.json";
import profils from "../../../e2e/fixtures/guide-profils.json";
import { rulesGuideSchema } from "@/lib/validation/rules-guide";
import { guideOfflinePages } from "./offline-pages";

const parse = (x: unknown) => rulesGuideSchema.parse(x);

describe("pages d'un guide à garder hors ligne", () => {
  const base = "/library/abc/guide";
  const g = parse(v2);
  const pages = guideOfflinePages(base, g);

  it("commence par les pages d'entrée, puis les thèmes et les fiches", () => {
    expect(pages.slice(0, 6)).toEqual([
      base,
      `${base}/partie`,
      `${base}/decouvrir`,
      `${base}/lexique`,
      `${base}/sources`,
      `${base}/demarrer`,
    ]);
    expect(pages).toContain(`${base}/theme/actions`);
    expect(pages).toContain(`${base}/fiche/amarrer`);
    expect(pages.some((p) => p.startsWith(`${base}/chemin/`))).toBe(true);
  });

  it("n'ajoute un onglet de fiche que s'il a du contenu", () => {
    // « amarrer » a un exemple et un détail ; « duel-solo » n'a qu'un essentiel.
    expect(pages).toContain(`${base}/fiche/amarrer?vue=exemple`);
    expect(pages).not.toContain(`${base}/fiche/duel-solo?vue=exemple`);
  });

  it("sans doublon, et jamais au-delà du plafond", () => {
    expect(new Set(pages).size).toBe(pages.length);
    const big = guideOfflinePages(base, parse(profils), 40);
    expect(big).toHaveLength(40);
    // Le plafond coupe les onglets d'abord, jamais les pages d'entrée.
    expect(big[0]).toBe(base);
  });
});
