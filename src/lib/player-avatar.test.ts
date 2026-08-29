import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  AVATAR_BACKGROUNDS,
  AVATAR_HAIRS,
  AVATAR_SKINS,
  EYE_STYLES,
  HAIR_STYLES,
  HEAD_SHAPES,
  avatarSeed,
  avatarTraits,
} from "./player-avatar";

describe("avatarSeed", () => {
  it("ignore la casse et les espaces", () => {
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
  it("donne toujours le même bonhomme pour le même prénom", () => {
    expect(avatarTraits("Marc")).toEqual(avatarTraits("Marc"));
    expect(avatarTraits("Marc")).toEqual(avatarTraits("  marc  "));
  });

  it("ne pioche que dans les palettes déclarées", () => {
    for (const name of ["Marc", "Léa", "Sarah", "Thibault", "Zoé", "X"]) {
      const t = avatarTraits(name);
      expect(AVATAR_BACKGROUNDS).toContain(t.background);
      expect(AVATAR_SKINS).toContain(t.skin);
      expect(AVATAR_HAIRS).toContain(t.hair);
      expect(HEAD_SHAPES).toContain(t.head);
      expect(HAIR_STYLES).toContain(t.hairStyle);
      expect(EYE_STYLES).toContain(t.eyes);
      expect(ACCESSORIES).toContain(t.accessory);
    }
  });

  it("tient debout sur un prénom vide", () => {
    const t = avatarTraits("");
    expect(t.initial).toBe("?");
    expect(AVATAR_BACKGROUNDS).toContain(t.background);
  });

  it("sort l'initiale en majuscule", () => {
    expect(avatarTraits("marc").initial).toBe("M");
    expect(avatarTraits("  élodie").initial).toBe("É");
  });

  // Le vrai risque produit : quatre amis autour d'une table qui se
  // ressemblent tous. On ne peut pas garantir l'unicité, mais on peut
  // vérifier que la répartition n'est pas dégénérée.
  it("varie assez pour qu'une tablée ne soit pas monochrome", () => {
    const noms = [
      "Marc", "Léa", "Sarah", "Thibault", "Camille", "Hugo",
      "Manon", "Julien", "Alice", "Nicolas", "Chloé", "Maxime",
    ];
    const fonds = new Set(noms.map((n) => avatarTraits(n).background));
    const visages = new Set(
      noms.map((n) => {
        const t = avatarTraits(n);
        return `${t.head}/${t.hairStyle}/${t.eyes}`;
      }),
    );
    expect(fonds.size).toBeGreaterThanOrEqual(4);
    expect(visages.size).toBeGreaterThanOrEqual(8);
  });
});

describe("répartition des traits", () => {
  // Garde-fou contre une régression du tireur. Le premier jet prenait
  // `state % n` : les bits de poids faible d'un xorshift sont mal mélangés,
  // et un clin d'œil sortait 40 % du temps au lieu de 25 %. Ce test ne
  // vérifie pas l'uniformité parfaite — c'est un avatar, pas un tirage au
  // sort — mais il attrape un biais franc.
  const NOMS = [
    "Marc", "Lea", "Sarah", "Thibault", "Camille", "Hugo", "Manon", "Julien",
    "Alice", "Nicolas", "Chloe", "Maxime", "Zoe", "Antoine", "Ines", "Paul",
    "Emma", "Lucas", "Jade", "Theo", "Louise", "Gabriel", "Anna", "Raphael",
    "Nina", "Adam", "Sofia", "Yanis", "Clara", "Enzo", "Lina", "Noah",
    "Rose", "Tom", "Eva", "Sacha", "Iris", "Milo", "Jules", "Bruno",
    "Aline", "Karim", "Sonia", "Victor", "Elsa", "Omar", "Nadia", "Felix",
  ];

  function repartition(cle: "eyes" | "mouth" | "head" | "accessory") {
    const compte = new Map<string, number>();
    for (const nom of NOMS) {
      const v = String(avatarTraits(nom)[cle]);
      compte.set(v, (compte.get(v) ?? 0) + 1);
    }
    return compte;
  }

  it.each(["eyes", "mouth", "head", "accessory"] as const)(
    "ne laisse aucune valeur de %s écraser les autres",
    (cle) => {
      const compte = repartition(cle);
      const total = NOMS.length;
      const max = Math.max(...compte.values());
      // Aucune valeur ne doit dépasser 40 % du tirage. Le bug d'origine
      // atteignait exactement 40 % — le seuil le rattraperait.
      expect(max / total).toBeLessThan(0.4);
    },
  );

  it("utilise toutes les valeurs possibles des yeux", () => {
    expect(repartition("eyes").size).toBe(EYE_STYLES.length);
  });
});
