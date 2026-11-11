// Avatars de joueurs — un pion (meeple) par joueur, tiré de son prénom.
//
// Pourquoi générer plutôt qu'uploader ? Le MVP exclut l'upload d'images, et
// c'est une bonne contrainte : pas de stockage, pas de redimensionnement,
// pas de modération, pas de fichier orphelin quand un joueur disparaît.
// Un prénom suffit — et le même prénom donne toujours le même pion, sur
// tous les appareils, sans réseau.
//
// ── Le style ────────────────────────────────────────────────────────────
//
// Un meeple, le pion des jeux de société, à la couleur du joueur, posé sur
// un disque de papier, avec son initiale en capitales étroites (la police
// des titres). Deux choses seulement varient, la couleur et la lettre. Le
// dessin lui-même est dans components/player/player-avatar.tsx.
//
// ── Ce qui a changé, et pourquoi ────────────────────────────────────────
//
// La version précédente tirait au sort un personnage de dessin animé (un
// chat, un robot, une tasse…), puis un chapeau, des yeux et un décor.
// Cinq tirages indépendants : on voyait que les morceaux étaient assemblés
// au hasard (un cactus à casquette qui cligne de l'œil), et le style
// n'avait rien à voir avec le reste de l'app. Un pion ne prétend rien :
// il dit « c'est le pion de Léa », et se lit à 20 px comme à 120.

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

/**
 * Les couleurs de pion : la palette de l'app (vermillon, moutarde, sapin,
 * ardoise, prune…), dans des tons assez soutenus pour porter une lettre
 * claire. Contraste de la lettre papier (#fffdf8) sur chacune : 3,6:1 au
 * moins, pour une lettre grasse de grande taille.
 */
export const AVATAR_COLORS = [
  "#B8402F", // vermillon
  "#E05A47", // corail
  "#B76C03", // ocre (moutarde foncée)
  "#2F6B57", // sapin
  "#477095", // ardoise
  "#8C3B5E", // prune
  "#BF648A", // rose
  "#2A211B", // encre
] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];

export type AvatarTraits = {
  color: AvatarColor;
  /** Première lettre du prénom, en capitale. */
  initial: string;
};

/**
 * Graine d'un pion : le prénom normalisé (cf. normalizePlayerName).
 * Même prénom, même pion — « Chloé » et « Chloe » compris.
 */
export function avatarSeed(name: string): string {
  return normalizePlayerName(name);
}

/**
 * Traits d'un joueur. Déterministe : même prénom, même pion, toujours.
 *
 * Volontairement indexé sur le PRÉNOM et pas sur l'identifiant en base :
 * un invité qui rejoint trois soirées différentes garde le même pion,
 * alors que ses Participant sont trois lignes distinctes.
 */
export function avatarTraits(name: string): AvatarTraits {
  const seed = avatarSeed(name);
  return {
    color: pickFrom(seed || "joueur", AVATAR_COLORS),
    // Array.from : une lettre accentuée ou un émoji reste entier.
    initial: (Array.from(name.trim())[0] ?? "?").toUpperCase(),
  };
}
