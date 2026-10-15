// Avatars de joueurs — une troupe de personnages, tirée du prénom.
//
// Pourquoi générer plutôt qu'uploader ? Le MVP exclut l'upload d'images, et
// c'est une bonne contrainte : pas de stockage, pas de redimensionnement,
// pas de modération, pas de fichier orphelin quand un joueur disparaît.
// Un prénom suffit — et le même prénom donne toujours le même personnage,
// sur tous les appareils, sans réseau.
//
// ── Le style ────────────────────────────────────────────────────────────
//
// Dessin animé américain des années 30-50, école « rubber hose » (Fleischer,
// premiers Disney, et leur descendance moderne façon Cuphead) :
//
//   - un CONTOUR NOIR ÉPAIS sur tout, c'est la signature du style ;
//   - des yeux en grands ovales blancs à pupille noire ;
//   - des visages crème plutôt que des carnations réalistes ;
//   - deux joues roses, un sourire ouvert avec la langue ;
//   - un fond circulaire en aplat saturé.
//
// ── Ce qui a changé, et pourquoi ────────────────────────────────────────
//
// La première version dessinait des humains qui ne différaient que par la
// coiffure. À 24 px ils devenaient une bouillie indistincte — j'avais posé
// un plancher de taille pour contourner le problème.
//
// C'est la SILHOUETTE qui se lit en petit, pas le détail. Une troupe de
// personnages (un chat, un robot, un fantôme, une tasse) se distingue à
// n'importe quelle taille, parce que chacun a une forme extérieure qui
// n'appartient qu'à lui. Le plancher n'a plus lieu d'être.
//
// Rien n'est repris d'une œuvre existante : les formes sont décrites ici en
// primitives, et le casting est le nôtre.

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
 * Suite déterministe de petits entiers tirés d'une graine.
 * Chaque appel de `pick` avance d'un cran, donc l'ordre des appels compte —
 * c'est voulu : il fige l'apparence d'un joueur une fois pour toutes.
 */
function makePicker(seed: string) {
  let state = hash(seed) || 1;
  return function pick<T>(options: readonly T[]): T {
    // Xorshift32 : suffisant pour répartir, tient en trois lignes.
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    // On ramène l'état sur [0,1) plutôt que de prendre un modulo.
    // Les bits de poids FAIBLE d'un xorshift sont les moins bien mélangés :
    // avec `state % 4`, un clin d'œil sortait dans 40 % des cas au lieu de
    // 25 %. Diviser par 2^32 fait porter le tirage sur les bits de poids
    // fort, et la répartition redevient plate.
    return options[Math.floor((state / 4294967296) * options.length)]!;
  };
}

/**
 * Fonds : aplats saturés d'affiche, jamais de dégradé.
 * Assez foncés pour que le contour noir et le crème du personnage
 * ressortent tous les deux.
 */
export const AVATAR_BACKGROUNDS = [
  "#E8544A", // rouge corail
  "#F2B32E", // jaune moutarde
  "#7B4FA8", // violet
  "#2F8C86", // sarcelle
  "#5C9E3F", // vert pomme
  "#4A7BC8", // bleu
  "#E07A2F", // orange
  "#D9738C", // rose
] as const;

/**
 * Le casting. Chacun a une silhouette qui n'appartient qu'à lui — c'est
 * ce qui les rend reconnaissables en vignette de 24 px.
 */
export const CHARACTERS = [
  "chat",
  "robot",
  "fantome",
  "crocodile",
  "tasse",
  "pingouin",
  "chien",
  "crane",
  "cactus",
  "fleur",
  "poisson",
  "bombe",
] as const;

/** Couvre-chefs et nœuds. Peu nombreux : le personnage porte l'identité. */
export const ACCESSORIES = [
  "aucun",
  "haut-de-forme",
  "casquette",
  "noeud",
  "helice",
] as const;

export const EYE_STYLES = ["grands", "clin", "etoiles", "mi-clos"] as const;

/** Petits éléments de fond, comme sur une affiche. */
export const SPARKLES = ["aucun", "etoiles", "traits"] as const;

export type Character = (typeof CHARACTERS)[number];
export type Accessory = (typeof ACCESSORIES)[number];
export type EyeStyle = (typeof EYE_STYLES)[number];
export type Sparkle = (typeof SPARKLES)[number];

export type AvatarTraits = {
  background: string;
  character: Character;
  accessory: Accessory;
  eyes: EyeStyle;
  sparkle: Sparkle;
  /** Initiale, utilisée en repli et pour l'alternative textuelle. */
  initial: string;
};

/**
 * Graine d'un personnage : le prénom normalisé (cf. normalizePlayerName).
 * Même prénom, même personnage — « Chloé » et « Chloe » compris.
 */
export function avatarSeed(name: string): string {
  return normalizePlayerName(name);
}

/**
 * Traits d'un joueur. Déterministe : même prénom, même personnage, toujours.
 *
 * Volontairement indexé sur le PRÉNOM et pas sur l'identifiant en base :
 * un invité qui rejoint trois soirées différentes garde le même visage,
 * alors que ses Participant sont trois lignes distinctes.
 */
export function avatarTraits(name: string): AvatarTraits {
  const seed = avatarSeed(name);
  const pick = makePicker(seed || "joueur");

  const character = pick(CHARACTERS);
  const background = pick(AVATAR_BACKGROUNDS);
  let accessory = pick(ACCESSORIES);
  const eyes = pick(EYE_STYLES);
  const sparkle = pick(SPARKLES);

  // Quelques personnages portent déjà quelque chose sur la tête : leur
  // ajouter un chapeau produit un empilement illisible en vignette.
  const teteOccupee: readonly Character[] = ["cactus", "fleur", "bombe", "poisson"];
  if (teteOccupee.includes(character) && accessory !== "noeud") {
    accessory = "aucun";
  }

  return {
    background,
    character,
    accessory,
    eyes,
    sparkle,
    initial: (name.trim()[0] ?? "?").toUpperCase(),
  };
}
