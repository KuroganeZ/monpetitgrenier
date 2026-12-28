import { describe, expect, it } from "vitest";
import { AVATAR_COUNT, AVATAR_IMAGES, LEGACY_AVATAR_IMAGES, avatarPngFile, legacyAvatarImage, avatarSeed, avatarTraits } from "./player-avatar";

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
  it("donne toujours le même dé au même prénom", () => {
    expect(avatarTraits("Marc")).toEqual(avatarTraits("Marc"));
    expect(avatarTraits("Marc").image).toBe(avatarTraits("  marc  ").image);
    expect(avatarTraits("Chloé").image).toBe(avatarTraits("Chloe").image);
  });

  it("ne renvoie que des dés de la planche", () => {
    for (const name of ["Marc", "Léa", "Jean-Baptiste", "X", "张伟"]) {
      expect(AVATAR_IMAGES).toContain(avatarTraits(name).image);
    }
  });

  it("nomme les vingt images de de-01 à de-20", () => {
    expect(AVATAR_IMAGES).toHaveLength(AVATAR_COUNT);
    expect(AVATAR_IMAGES[0]).toBe("/avatars/club57/de-01.webp");
    expect(AVATAR_IMAGES[19]).toBe("/avatars/club57/de-20.webp");
  });

  it("préserve le numéro, la couleur et le secours historique de chaque dé", () => {
    expect(AVATAR_COUNT).toBe(20);
    for (let i = 1; i <= AVATAR_COUNT; i++) {
      const file = `de-${String(i).padStart(2, "0")}`;
      expect(AVATAR_IMAGES[i - 1]).toBe(`/avatars/club57/${file}.webp`);
      expect(LEGACY_AVATAR_IMAGES[i - 1]).toBe(`/avatars/${file}.webp`);
      expect(legacyAvatarImage(AVATAR_IMAGES[i - 1]!)).toBe(LEGACY_AVATAR_IMAGES[i - 1]);
      expect(avatarPngFile(AVATAR_IMAGES[i - 1]!)).toBe(`avatars/png/club57/${file}.png`);
      expect(avatarPngFile(LEGACY_AVATAR_IMAGES[i - 1]!)).toBe(`avatars/png/${file}.png`);
    }
    expect(() => avatarPngFile("/avatars/../config.png")).toThrow("Image de dé inconnue");
  });

  it("tient debout sur un prénom vide", () => {
    const t = avatarTraits("");
    expect(t.initial).toBe("?");
    expect(AVATAR_IMAGES).toContain(t.image);
  });

  it("met l'initiale en capitale, accent compris", () => {
    expect(avatarTraits("marc").initial).toBe("M");
    expect(avatarTraits("  élodie").initial).toBe("É");
  });

  // Le vrai risque produit : quatre amis autour d'une table qui ont tous
  // le même dé.
  it("varie assez pour qu'une tablée ne soit pas monotone", () => {
    const noms = [
      "Marc", "Léa", "Sarah", "Thibault", "Camille", "Hugo",
      "Manon", "Julien", "Alice", "Nicolas", "Chloé", "Maxime",
    ];
    const des = new Set(noms.map((n) => avatarTraits(n).image));
    expect(des.size).toBeGreaterThanOrEqual(8);
  });
});

describe("répartition des dés", () => {
  // Garde-fou contre une régression du tireur. Un premier jet prenait
  // `state % n` : les bits de poids faible d'un xorshift sont mal
  // mélangés, et certaines valeurs sortaient deux fois plus que d'autres.
  // Ce test ne vérifie pas l'uniformité parfaite — c'est un avatar, pas un
  // tirage au sort — mais il attrape un biais franc.
  const NOMS = Array.from({ length: 200 }, (_, i) => `personne-${i}`);
  const compte = new Map<string, number>();
  for (const nom of NOMS) {
    const c = avatarTraits(nom).image;
    compte.set(c, (compte.get(c) ?? 0) + 1);
  }

  it("ne laisse aucun dé écraser les autres", () => {
    expect(Math.max(...compte.values()) / NOMS.length).toBeLessThan(0.15);
  });

  it("utilise tous les dés", () => {
    expect(compte.size).toBe(AVATAR_COUNT);
  });
});
