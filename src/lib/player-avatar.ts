// Avatars de joueurs — traits tirés d'un prénom, logique pure.
//
// Pourquoi générer plutôt qu'uploader ? Le MVP exclut l'upload d'images, et
// c'est une bonne contrainte : pas de stockage, pas de redimensionnement,
// pas de modération, pas de fichier orphelin quand un joueur disparaît.
// Un prénom suffit — et le même prénom donne toujours le même bonhomme,
// sur tous les appareils, sans réseau.
//
// Le style visé est celui des cartoons des années 50 (l'école UPA :
// Gerald McBoing-Boing, Mister Magoo) :
//   - aplats francs, aucune ombre, aucun dégradé ;
//   - formes géométriques simples, têtes plus larges que hautes ;
//   - palette réduite et un peu passée — moutarde, sarcelle, corail ;
//   - un décalage de repérage, comme une lithographie mal calée, qui
//     donne l'impression d'un imprimé plutôt que d'un rendu d'écran.
//
// Rien n'est repris d'une application existante : les formes sont décrites
// ici en primitives, et le vocabulaire (coupes, accessoires) est le nôtre.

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

/** Fonds : teintes sourdes d'époque, jamais saturées. */
export const AVATAR_BACKGROUNDS = [
  "#D9A441", // moutarde
  "#2E7D74", // sarcelle
  "#C9573F", // corail brûlé
  "#6A8CA8", // bleu ardoise
  "#7C8C4A", // olive
  "#9C5B7A", // prune poussiéreuse
  "#C2733A", // ocre
  "#4F6B8A", // bleu de travail
] as const;

/** Carnations : gamme papier, volontairement peu nombreuses et neutres. */
export const AVATAR_SKINS = [
  "#F2DCC0",
  "#E8C39E",
  "#C98F63",
  "#9C6440",
  "#6E432B",
] as const;

/** Cheveux, chapeaux, accessoires : encre et couleurs d'imprimerie. */
export const AVATAR_HAIRS = [
  "#23201C", // encre
  "#4A3728", // brun
  "#8C5A2B", // roux
  "#C9B28A", // blond cendré
  "#6E6E6E", // gris
  "#2E4756", // bleu nuit
] as const;

export const HEAD_SHAPES = ["large", "carre", "oeuf", "poire"] as const;
export const HAIR_STYLES = [
  "brosse",
  "meche",
  "chignon",
  "casquette",
  "boucles",
  "degarni",
] as const;
export const EYE_STYLES = ["points", "arcs", "ronds", "clin"] as const;
export const MOUTH_STYLES = ["trait", "sourire", "petit-o", "sourire-large"] as const;
export const ACCESSORIES = ["aucun", "noeud", "lunettes", "foulard", "pull-col"] as const;

/** Vêtements : le buste, qui ancre la tête et porte les accessoires. */
export const AVATAR_GARMENTS = [
  "#3F5A6B",
  "#7A4A3C",
  "#4C6B4A",
  "#8A6B3A",
  "#5A4A6B",
  "#2E4756",
] as const;

export type HeadShape = (typeof HEAD_SHAPES)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];
export type EyeStyle = (typeof EYE_STYLES)[number];
export type MouthStyle = (typeof MOUTH_STYLES)[number];
export type Accessory = (typeof ACCESSORIES)[number];

export type AvatarTraits = {
  background: string;
  skin: string;
  hair: string;
  head: HeadShape;
  hairStyle: HairStyle;
  eyes: EyeStyle;
  mouth: MouthStyle;
  accessory: Accessory;
  garment: string;
  /** Décalage de repérage, en unités du viewBox 100×100. */
  offset: { x: number; y: number };
  /** Initiale, utilisée en repli et pour l'alternative textuelle. */
  initial: string;
};

/** Vrai si le caractère est un diacritique combinant (U+0300 à U+036F). */
function isCombiningMark(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= 0x0300 && code <= 0x036f;
}

/**
 * Normalise le prénom pour que « Alex », « alex » et « ALEX » donnent le
 * même bonhomme — et « Chloé » le même que « Chloe ».
 *
 * On décompose en NFD puis on retire les diacritiques un par un plutôt
 * qu'avec une expression régulière : la classe de caractères combinants
 * s'écrit avec des codes qui se copient mal d'un fichier à l'autre, et un
 * `charCodeAt` se relit sans deviner.
 */
export function avatarSeed(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .split("")
    .filter((char) => !isCombiningMark(char))
    .join("");
}

/**
 * Traits d'un joueur. Déterministe : même prénom, même bonhomme, toujours.
 *
 * Volontairement indexé sur le PRÉNOM et pas sur l'identifiant en base :
 * un invité qui rejoint trois soirées différentes garde le même visage,
 * alors que ses Participant sont trois lignes distinctes.
 */
export function avatarTraits(name: string): AvatarTraits {
  const seed = avatarSeed(name);
  const pick = makePicker(seed || "joueur");

  return {
    background: pick(AVATAR_BACKGROUNDS),
    skin: pick(AVATAR_SKINS),
    hair: pick(AVATAR_HAIRS),
    head: pick(HEAD_SHAPES),
    hairStyle: pick(HAIR_STYLES),
    eyes: pick(EYE_STYLES),
    mouth: pick(MOUTH_STYLES),
    accessory: pick(ACCESSORIES),
    garment: pick(AVATAR_GARMENTS),
    offset: {
      x: pick([-2.5, -1.5, 1.5, 2.5]),
      y: pick([-2, -1, 1, 2]),
    },
    initial: (name.trim()[0] ?? "?").toUpperCase(),
  };
}
