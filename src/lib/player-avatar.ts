// Avatars de joueurs — un dé personnage par joueur, tiré de son prénom.
//
// Pourquoi des images fixes plutôt qu'un upload ? Le MVP exclut l'upload
// d'images, et c'est une bonne contrainte : pas de stockage, pas de
// redimensionnement, pas de modération, pas de fichier orphelin quand un
// joueur disparaît. Un prénom suffit — et le même prénom donne toujours le
// même dé, sur tous les appareils.
//
// ── Les dés ─────────────────────────────────────────────────────────────
//
// Vingt dés personnages Club 57, même ordre et mêmes identifiants que la
// planche d'origine (de-01 à de-20). Les sprites WebP transparents de
// 256 px contiennent la silhouette entière, conçue pour le disque du jeton.
// L'ancien jeu d'images reste disponible comme secours (et pour un rollback).
//
// Ils remplacent les meeples à initiale, version d'attente, et avant eux
// des personnages assemblés au hasard (corps, chapeau, yeux, décor tirés
// séparément), où l'on voyait les morceaux. Chaque dé est ici dessiné en
// entier : seul le choix du dé est tiré.

import { normalizePlayerName } from "@/lib/player-name";

/** Hachage FNV-1a 32 bits — stable, court, sans dépendance. */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Un tirage déterministe dans une liste, à partir d'une graine.
 *
 * Xorshift32, puis on ramène l'état sur [0,1) plutôt que de prendre un
 * modulo : les bits de poids FAIBLE d'un xorshift sont les moins bien
 * mélangés, et `state % n` favorisait franchement certaines valeurs.
 */
function pickFrom<T>(seed: string, options: readonly T[]): T {
  let state = hash(seed) || 1;
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  state >>>= 0;
  return options[Math.floor((state / 4294967296) * options.length)]!;
}

/** Nombre de dés sur la planche. */
export const AVATAR_COUNT = 20;

/** Les anciennes images restent disponibles à leur adresse historique. */
export const LEGACY_AVATAR_IMAGES = Array.from(
  { length: AVATAR_COUNT },
  (_, i) => `/avatars/de-${String(i + 1).padStart(2, "0")}.webp`,
);

/** Nouvelle collection, même ordre et même index de sélection. */
export const AVATAR_IMAGES = LEGACY_AVATAR_IMAGES.map(
  (image) => image.replace("/avatars/", "/avatars/club57/"),
);

/** Secours à l'identique, jamais de tirage ni de réattribution. */
export function legacyAvatarImage(image: string): string {
  const index = AVATAR_IMAGES.indexOf(image);
  return index < 0 ? image : LEGACY_AVATAR_IMAGES[index]!;
}

/** PNG correspondant, pour les exports Satori (pas de WebP pris en charge). */
export function avatarPngFile(image: string): string {
  if (!AVATAR_IMAGES.includes(image) && !LEGACY_AVATAR_IMAGES.includes(image)) {
    throw new Error("Image de dé inconnue");
  }
  return image.slice(1).replace(/^avatars\//, "avatars/png/").replace(/\.webp$/, ".png");
}

export type AvatarTraits = {
  /** Chemin de l'image du dé. */
  image: string;
  /** Première lettre du prénom, en capitale (alternative textuelle). */
  initial: string;
};

/**
 * Graine d'un dé : le prénom normalisé (cf. normalizePlayerName).
 * Même prénom, même dé — « Chloé » et « Chloe » compris.
 */
export function avatarSeed(name: string): string {
  return normalizePlayerName(name);
}

/**
 * Traits d'un joueur. Déterministe : même prénom, même dé, toujours.
 *
 * Volontairement indexé sur le PRÉNOM et pas sur l'identifiant en base :
 * un invité qui rejoint trois soirées différentes garde le même dé,
 * alors que ses Participant sont trois lignes distinctes.
 */
export function avatarTraits(name: string): AvatarTraits {
  const seed = avatarSeed(name);
  return {
    image: pickFrom(seed || "joueur", AVATAR_IMAGES),
    // Array.from : une lettre accentuée ou un émoji reste entier.
    initial: (Array.from(name.trim())[0] ?? "?").toUpperCase(),
  };
}
