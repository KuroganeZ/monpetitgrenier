import { describe, expect, it } from "vitest";
import { AVATAR_COLORS, avatarSeed, avatarTraits } from "./player-avatar";

describe("avatarSeed", () => {
  it("ignore la casse et les espaces autour", () => {
    expect(avatarSeed("  Alex ")).toBe("alex");
    expect(avatarSeed("ALEX")).toBe("alex");
  });

  it("ignore les accents", () => {
    expect(avatarSeed("Chloé")).toBe("chloe");
    expect(avatarSeed("Loïc")).toBe("loic");
    expect(avatarSeed("Émile")).toBe("emile");
  });

  it("distingue deux prénoms différents", () => {
    expect(avatarSeed("Alex")).not.toBe(avatarSeed("Alexandre"));
  });
});

describe("avatarTraits", () => {
  it("donne toujours le même jeton au même prénom", () => {
    expect(avatarTraits("Marc")).toEqual(avatarTraits("Marc"));
    expect(avatarTraits("Marc").color).toBe(avatarTraits("  marc  ").color);
    expect(avatarTraits("Chloé").color).toBe(avatarTraits("Chloe").color);
  });

  it("ne renvoie que des couleurs de la palette", () => {
    for (const name of ["Marc", "Léa", "Jean-Baptiste", "X", "张伟"]) {
      expect(AVATAR_COLORS).toContain(avatarTraits(name).color);
    }
  });

  it("tient debout sur un prénom vide", () => {
    const t = avatarTraits("");
    expect(t.initial).toBe("?");
    expect(AVATAR_COLORS).toContain(t.color);
  });

  it("met l'initiale en capitale, accent compris", () => {
    expect(avatarTraits("marc").initial).toBe("M");
    expect(avatarTraits("  élodie").initial).toBe("É");
  });

  // Le vrai risque produit : quatre amis autour d'une table qui ont tous
  // le même jeton. La couleur est ce qui les distingue.
  it("varie assez pour qu'une tablée ne soit pas monotone", () => {
    const noms = [
      "Marc", "Léa", "Sarah", "Thibault", "Camille", "Hugo",
      "Manon", "Julien", "Alice", "Nicolas", "Chloé", "Maxime",
    ];
    const couleurs = new Set(noms.map((n) => avatarTraits(n).color));
    expect(couleurs.size).toBeGreaterThanOrEqual(5);
  });
});

describe("répartition des couleurs", () => {
  // Garde-fou contre une régression du tireur. Un premier jet prenait
  // `state % n` : les bits de poids faible d'un xorshift sont mal
  // mélangés, et certaines valeurs sortaient deux fois plus que d'autres.
  // Ce test ne vérifie pas l'uniformité parfaite — c'est un avatar, pas un
  // tirage au sort — mais il attrape un biais franc.
  const NOMS = Array.from({ length: 200 }, (_, i) => `personne-${i}`);
  const compte = new Map<string, number>();
  for (const nom of NOMS) {
    const c = avatarTraits(nom).color;
    compte.set(c, (compte.get(c) ?? 0) + 1);
  }

  it("ne laisse aucune couleur écraser les autres", () => {
    expect(Math.max(...compte.values()) / NOMS.length).toBeLessThan(0.3);
  });

  it("utilise toutes les couleurs", () => {
    expect(compte.size).toBe(AVATAR_COLORS.length);
  });
});
