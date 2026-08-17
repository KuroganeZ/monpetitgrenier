import { describe, expect, it } from "vitest";
import {
  DEFAULT_GAME_TAB,
  GAME_TAB_KEYS,
  buildHref,
  buildTabHref,
  parseGameTab,
} from "./game-detail-tabs";

describe("parseGameTab", () => {
  it("retombe sur l'onglet par défaut quand le paramètre est absent", () => {
    expect(parseGameTab(undefined)).toBe(DEFAULT_GAME_TAB);
    expect(parseGameTab("")).toBe(DEFAULT_GAME_TAB);
  });

  it("accepte les clés valides", () => {
    for (const key of GAME_TAB_KEYS) {
      expect(parseGameTab(key)).toBe(key);
    }
  });

  it("retombe sur le défaut pour une clé inconnue plutôt que d'échouer", () => {
    // Un invité peut recevoir un vieux lien : il doit voir la fiche,
    // jamais une 404.
    expect(parseGameTab("nimportequoi")).toBe(DEFAULT_GAME_TAB);
    expect(parseGameTab("PARTIES")).toBe(DEFAULT_GAME_TAB);
  });

  it("prend la première valeur exploitable d'un paramètre répété", () => {
    expect(parseGameTab(["parties", "regles"])).toBe("parties");
    expect(parseGameTab(["inconnu", "regles"])).toBe("regles");
    expect(parseGameTab([])).toBe(DEFAULT_GAME_TAB);
  });

  it("refuse un onglet valide mais non autorisé (fiche invité)", () => {
    // « parties » contient l'historique et le coût par partie : jamais
    // exposé aux invités, même si l'URL le demande explicitement.
    const guest = ["jeu", "regles"] as const;
    expect(parseGameTab("parties", guest)).toBe("jeu");
    expect(parseGameTab("regles", guest)).toBe("regles");
  });
});

describe("buildTabHref", () => {
  it("omet le paramètre pour l'onglet par défaut (URL canonique)", () => {
    expect(buildTabHref("/library/abc", {}, DEFAULT_GAME_TAB)).toBe(
      "/library/abc",
    );
  });

  it("écrit le paramètre pour les autres onglets", () => {
    expect(buildTabHref("/library/abc", {}, "parties")).toBe(
      "/library/abc?onglet=parties",
    );
  });

  it("préserve les autres paramètres — le piège du href relatif", () => {
    // `href="?onglet=parties"` remplacerait toute la query string et
    // ferait perdre aidMode. C'est le bug que cette fonction évite.
    const href = buildTabHref(
      "/library/abc",
      { aidMode: "expert" },
      "regles",
    );
    expect(href).toContain("aidMode=expert");
    expect(href).toContain("onglet=regles");
  });

  it("remplace l'onglet courant au lieu de l'empiler", () => {
    const href = buildTabHref(
      "/library/abc",
      { onglet: "parties", aidMode: "expert" },
      "regles",
    );
    expect(href).toBe("/library/abc?aidMode=expert&onglet=regles");
    expect(href).not.toContain("onglet=parties");
  });

  it("retire le paramètre en revenant à l'onglet par défaut", () => {
    const href = buildTabHref(
      "/library/abc",
      { onglet: "parties" },
      DEFAULT_GAME_TAB,
    );
    expect(href).toBe("/library/abc");
  });

  it("préserve l'onglet quand on change un AUTRE paramètre", () => {
    // Le bug symétrique : `href="?aidMode=expert"` depuis l'onglet
    // « regles » renverrait sur l'onglet par défaut.
    const href = buildHref(
      "/library/abc",
      { onglet: "regles" },
      { aidMode: "expert" },
    );
    expect(href).toContain("onglet=regles");
    expect(href).toContain("aidMode=expert");
  });

  it("retire un paramètre avec null", () => {
    const href = buildHref(
      "/library/abc",
      { onglet: "regles", aidMode: "expert" },
      { aidMode: null },
    );
    expect(href).toBe("/library/abc?onglet=regles");
  });

  it("ignore les valeurs vides et déplie les paramètres répétés", () => {
    const href = buildTabHref(
      "/library/abc",
      { vide: "", multi: ["un", "deux"] },
      "parties",
    );
    expect(href).not.toContain("vide");
    expect(href).toContain("multi=un");
    expect(href).not.toContain("multi=deux");
  });
});
