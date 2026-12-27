import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RulesGuideCard } from "./rules-guide-card";

function occurrences(markup: string, href: string) {
  return markup.split(`href="${href}"`).length - 1;
}

describe("entrées du guide des règles", () => {
  for (const base of ["/library/game/guide", "/n/soir/jeux/game/guide", "/l/ami/jeux/game/guide"]) {
    it(`distingue apprentissage, sommaire et table (${base})`, () => {
      const markup = renderToStaticMarkup(<RulesGuideCard base={base} learningHref={`${base}/decouvrir`} />);
      expect(occurrences(markup, `${base}/decouvrir`)).toBe(1);
      expect(markup).toContain("Apprendre avec Griotte");
      expect(occurrences(markup, base)).toBe(1);
      expect(markup).toContain("Sommaire du guide");
      expect(occurrences(markup, `${base}/partie`)).toBe(1);
      expect(markup).not.toContain("Parcours complet");
    });
  }
  it("conserve les destinations et libellés historiques sans parcours illustré", () => {
    const base = "/library/game/guide";
    const markup = renderToStaticMarkup(<RulesGuideCard base={base} />);
    expect(occurrences(markup, base)).toBe(1);
    expect(occurrences(markup, `${base}/decouvrir`)).toBe(1);
    expect(occurrences(markup, `${base}/partie`)).toBe(1);
    expect(markup).toContain("Parcours complet");
    expect(markup).not.toContain("Sommaire du guide");
  });
});
