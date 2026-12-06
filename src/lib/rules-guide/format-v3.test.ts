// Format 3 du guide des règles : la mise en forme. Cinq blocs (titre,
// encadre, suite, chiffres, points) et le surligné ==texte==.

import { describe, expect, it } from "vitest";
import v2 from "../../../e2e/fixtures/guide-v2.json";
import v3 from "../../../e2e/fixtures/guide-v3.json";
import { blockTexts, rulesGuideImportSchema, rulesGuideSchema } from "@/lib/validation/rules-guide";
import { parseInline, plainText } from "./inline";
import { blocksToCards } from "./path";
import { searchGuide } from "./search";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const clone = (x: unknown): any => JSON.parse(JSON.stringify(x));
const issues = (x: unknown) => {
  const r = rulesGuideImportSchema.safeParse(x);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`);
};
const maree = (g: unknown) => clone(g).fiches.find((f: { id: string }) => f.id === "maree");

describe("format 3", () => {
  it("le guide d'essai v3 passe, et le v2 reste valide", () => {
    expect(issues(v3)).toEqual([]);
    expect(issues(v2)).toEqual([]);
    const g = rulesGuideSchema.parse(v3);
    const types = g.fiches.find((f) => f.id === "maree")!.essentiel.map((b) => b.t);
    expect(types).toEqual(expect.arrayContaining(["titre", "suite", "chiffres", "encadre", "points"]));
  });

  it("refuse un ton d'encadré, une icône ou une suite d'un seul élément inconnus", () => {
    const g = clone(v3);
    const f = g.fiches.find((x: { id: string }) => x.id === "maree");
    f.essentiel.push({ t: "encadre", ton: "danger", x: "Texte." });
    f.essentiel.push({ t: "points", x: [{ icone: "licorne", x: "Texte." }] });
    f.essentiel.push({ t: "suite", x: ["Seul"] });
    f.essentiel.push({ t: "chiffres", x: [{ valeur: "1234567890123", label: "trop long" }] });
    expect(issues(g)).toHaveLength(4);
  });

  it("contrôle les liens [[id]] des nouveaux blocs", () => {
    const g = clone(v3);
    g.fiches.find((x: { id: string }) => x.id === "maree").essentiel.push({
      t: "suite",
      x: ["Piocher", "[[nulle-part]]"],
    });
    expect(issues(g).join()).toMatch(/nulle-part/);
  });

  it("les textes des nouveaux blocs sont cherchables", () => {
    const texts = maree(v3).essentiel.flatMap(blockTexts);
    expect(texts).toContain("Placer au large");
    expect(texts).toContain("navire par marée");
    const g = rulesGuideSchema.parse(v3);
    expect(searchGuide(g, "défausse face cachée").some((r) => r.entry.id === "maree")).toBe(true);
  });

  it("le chemin de Griotte lit les nouveaux blocs", () => {
    const fiche = { id: "maree", titre: "La marée", position: 1, count: 1 };
    const cards = blocksToCards(maree(v3).essentiel, fiche);
    // L'intertitre ne fait pas de carte ; la suite, une étape par élément.
    expect(cards.filter((c) => c.kind === "etape")).toHaveLength(3);
    expect(cards.some((c) => c.kind === "texte" && c.lead.startsWith("**Règle clé** :"))).toBe(true);
  });
});

describe("surligné ==texte==", () => {
  it("marque le texte, gras et liens compris", () => {
    expect(parseInline("Place-le ==au **large**== puis [[amarrer]].")).toEqual([
      { kind: "text", text: "Place-le ", bold: false },
      { kind: "text", text: "au ", bold: false, mark: true },
      { kind: "text", text: "large", bold: true, mark: true },
      { kind: "text", text: " puis ", bold: false },
      { kind: "link", id: "amarrer", label: null, bold: false },
      { kind: "text", text: ".", bold: false },
    ]);
  });

  it("disparaît du texte brut", () => {
    expect(plainText("Une ==règle== clé.")).toBe("Une règle clé.");
  });
});
