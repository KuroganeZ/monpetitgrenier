import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  AVATAR_BACKGROUNDS,
  CHARACTERS,
  EYE_STYLES,
  SPARKLES,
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
  it("donne toujours le même personnage pour le même prénom", () => {
    expect(avatarTraits("Marc")).toEqual(avatarTraits("Marc"));
    expect(avatarTraits("Marc")).toEqual(avatarTraits("  marc  "));
    expect(avatarTraits("Chloé")).toEqual(avatarTraits("Chloe"));
  });

  it("ne pioche que dans les listes déclarées", () => {
    for (const name of ["Marc", "Léa", "Sarah", "Thibault", "Zoé", "X"]) {
      const t = avatarTraits(name);
      expect(AVATAR_BACKGROUNDS).toContain(t.background);
      expect(CHARACTERS).toContain(t.character);
      expect(ACCESSORIES).toContain(t.accessory);
      expect(EYE_STYLES).toContain(t.eyes);
      expect(SPARKLES).toContain(t.sparkle);
    }
  });

  it("tient debout sur un prénom vide", () => {
    const t = avatarTraits("");
    expect(t.initial).toBe("?");
    expect(CHARACTERS).toContain(t.character);
  });

  it("sort l'initiale en majuscule", () => {
    expect(avatarTraits("marc").initial).toBe("M");
    expect(avatarTraits("  élodie").initial).toBe("É");
  });

  // Un cactus avec un haut-de-forme par-dessus sa fleur, ou une bombe
  // coiffée d'une casquette sur sa mèche : l'empilement devient illisible
  // en vignette. Ces personnages n'acceptent qu'un nœud papillon.
  it("ne coiffe pas les personnages dont la tête est déjà occupée", () => {
    const occupes = ["cactus", "fleur", "bombe", "poisson"];
    // Large échantillon : on veut être sûr de tomber sur chacun d'eux.
    for (let i = 0; i < 400; i++) {
      const t = avatarTraits(`joueur-${i}`);
      if (occupes.includes(t.character)) {
        expect(["aucun", "noeud"]).toContain(t.accessory);
      }
    }
  });

  // Le vrai risque produit : quatre amis autour d'une table qui se
  // ressemblent tous. La silhouette est ce qui les distingue.
  it("varie assez pour qu'une tablée ne soit pas monotone", () => {
    const noms = [
      "Marc", "Léa", "Sarah", "Thibault", "Camille", "Hugo",
      "Manon", "Julien", "Alice", "Nicolas", "Chloé", "Maxime",
    ];
    const personnages = new Set(noms.map((n) => avatarTraits(n).character));
    const fonds = new Set(noms.map((n) => avatarTraits(n).background));
    expect(personnages.size).toBeGreaterThanOrEqual(6);
    expect(fonds.size).toBeGreaterThanOrEqual(4);
  });
});

describe("répartition des traits", () => {
  // Garde-fou contre une régression du tireur. Le premier jet prenait
  // `state % n` : les bits de poids faible d'un xorshift sont mal mélangés,
  // et un clin d'œil sortait 40 % du temps au lieu de 25 %. Ce test ne
  // vérifie pas l'uniformité parfaite — c'est un avatar, pas un tirage au
  // sort — mais il attrape un biais franc.
  const NOMS = Array.from({ length: 200 }, (_, i) => `personne-${i}`);

  function repartition(cle: "character" | "eyes" | "background" | "sparkle") {
    const compte = new Map<string, number>();
    for (const nom of NOMS) {
      const v = String(avatarTraits(nom)[cle]);
      compte.set(v, (compte.get(v) ?? 0) + 1);
    }
    return compte;
  }

  it.each(["character", "eyes", "background", "sparkle"] as const)(
    "ne laisse aucune valeur de %s écraser les autres",
    (cle) => {
      const compte = repartition(cle);
      const max = Math.max(...compte.values());
      expect(max / NOMS.length).toBeLessThan(0.45);
    },
  );

  it("fait apparaître les douze personnages", () => {
    expect(repartition("character").size).toBe(CHARACTERS.length);
  });

  it("utilise toutes les expressions", () => {
    expect(repartition("eyes").size).toBe(EYE_STYLES.length);
  });
});
