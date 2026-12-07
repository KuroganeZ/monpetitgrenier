import { describe, expect, it } from "vitest";
import { isTipTerm, parseInline, splitLead } from "./inline";

describe("parseInline", () => {
  it("sépare gras, liens et texte", () => {
    expect(parseInline("Un **mot** et [[pioche|la pioche]].")).toEqual([
      { kind: "text", text: "Un ", bold: false },
      { kind: "text", text: "mot", bold: true },
      { kind: "text", text: " et ", bold: false },
      { kind: "link", id: "pioche", label: "la pioche", bold: false },
      { kind: "text", text: ".", bold: false },
    ]);
  });
});

describe("splitLead", () => {
  it("reconnaît « **Terme** : suite » et « **Terme.** suite »", () => {
    expect(splitLead("**Dogme** : les Dogmes peuvent finir la partie.")).toEqual({
      term: "Dogme",
      rest: "Les Dogmes peuvent finir la partie.",
    });
    expect(splitLead("**Croissance.** Chaque tour, l'Esprit grandit.")).toEqual({
      term: "Croissance",
      rest: "Chaque tour, l'Esprit grandit.",
    });
    expect(splitLead("**Situation 1**: utilisez l'icône.")).toEqual({
      term: "Situation 1",
      rest: "Utilisez l'icône.",
    });
  });

  it("garde le reste tel quel, gras et liens compris", () => {
    expect(splitLead("**Bonus** : pioche **deux** cartes ([[pioche]]).")?.rest).toBe(
      "Pioche **deux** cartes ([[pioche]]).",
    );
    expect(splitLead("**Bonus** : [[pioche]] d'abord.")?.rest).toBe("[[pioche]] d'abord.");
  });

  it("ignore un gras qui n'ouvre pas un terme", () => {
    expect(splitLead("Le **premier** joueur commence.")).toBeNull();
    expect(splitLead("**Attention** les cartes restent cachées.")).toBeNull();
    expect(splitLead("**Seul** :")).toBeNull();
    expect(splitLead(`**${"x".repeat(61)}** : trop long.`)).toBeNull();
  });
});

describe("isTipTerm", () => {
  it("repère les conseils", () => {
    expect(isTipTerm("Conseil du livret")).toBe(true);
    expect(isTipTerm("Astuces")).toBe(true);
    expect(isTipTerm("Dogme")).toBe(false);
  });
});
