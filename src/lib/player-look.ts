// Le jeton d'un joueur — logique pure.
//
// Chaque ami du carnet a un jeton à lui : un dé (parmi les 20 de la
// planche, cf. lib/player-avatar.ts) posé sur un disque de couleur, cerné
// d'encre, avec son initiale. Le propriétaire choisit le dé et la couleur
// sur la fiche de l'ami ; deux amis n'ont jamais le même couple.
//
// Avant, le dé était tiré du prénom : personne ne le choisissait, et avec
// 20 dés deux amis sur six avaient toutes les chances de porter le même.
//
// Ce qui fait reconnaître quelqu'un, du plus petit au plus grand :
//   - l'initiale (deux lettres si elle est partagée) : lisible à 24 px, et
//     sans la couleur ;
//   - la couleur du disque ;
//   - le dé, à partir de 40 px.
//
// Les invités d'une soirée (sans fiche au carnet) gardent un dé tiré de
// leur prénom, sur un jeton neutre.

import { AVATAR_COUNT } from "@/lib/player-avatar";
import { normalizePlayerName } from "@/lib/player-name";

/**
 * Les couleurs de disque. Claires, pour que le dé (posé en « multiply »)
 * reste lisible dessus, dans les deux thèmes. L'aplat cerné d'encre est
 * réservé aux personnes : un tag est une pilule à liseré fin.
 */
export const AVATAR_COLORS = [
  { key: "moutarde", label: "Moutarde", value: "oklch(85.5% 0.135 82)" },
  { key: "ardoise", label: "Ardoise", value: "oklch(80% 0.08 247)" },
  { key: "prune", label: "Prune", value: "oklch(82% 0.086 355)" },
  { key: "tomate", label: "Tomate", value: "oklch(78% 0.13 31)" },
  { key: "sapin", label: "Sapin", value: "oklch(82% 0.08 169)" },
  { key: "sable", label: "Sable", value: "#e3d3b3" },
] as const;

export type AvatarColorKey = (typeof AVATAR_COLORS)[number]["key"];

export function isAvatarColor(key: unknown): key is AvatarColorKey {
  return AVATAR_COLORS.some((c) => c.key === key);
}

/** La couleur CSS d'un disque, ou null pour un jeton neutre. */
export function avatarColorValue(key: string | null | undefined): string | null {
  return AVATAR_COLORS.find((c) => c.key === key)?.value ?? null;
}

/** Un dé de la planche : entier de 1 à AVATAR_COUNT. */
export function isAvatarDie(die: unknown): die is number {
  return Number.isInteger(die) && (die as number) >= 1 && (die as number) <= AVATAR_COUNT;
}

type Pair = { die: number | null; color: string | null };

/** Vrai si un autre ami porte déjà ce couple dé + couleur. */
export function isLookTaken(look: Pair, others: Pair[]): boolean {
  return others.some((o) => o.die === look.die && o.color === look.color);
}

/**
 * Le premier jeton libre, pour un nouvel ami : la couleur la moins portée,
 * puis un dé que personne n'a encore (à défaut, le premier dé libre dans
 * cette couleur). null si les 120 couples sont pris.
 */
export function nextFreeLook(
  used: Pair[],
): { die: number; color: AvatarColorKey } | null {
  const count = (key: string) => used.filter((u) => u.color === key).length;
  const colors = [...AVATAR_COLORS].sort((a, b) => count(a.key) - count(b.key));
  const takenDice = new Set(used.map((u) => u.die));
  for (const color of colors) {
    const free = (die: number) => !isLookTaken({ die, color: color.key }, used);
    for (let die = 1; die <= AVATAR_COUNT; die++) {
      if (!takenDice.has(die) && free(die)) return { die, color: color.key };
    }
    for (let die = 1; die <= AVATAR_COUNT; die++) {
      if (free(die)) return { die, color: color.key };
    }
  }
  return null;
}

/** Les premières lettres d'un prénom, la première en capitale. */
function letters(name: string, n: number): string {
  const chars = Array.from(name.trim());
  const first = (chars[0] ?? "?").toUpperCase();
  return n === 1 ? first : first + chars.slice(1, n).join("").toLowerCase();
}

/**
 * L'initiale de chaque ami, par prénom normalisé : une lettre, ou deux
 * quand plusieurs amis partagent la première (« Lé » et « Lu » pour Léa et
 * Lucas). Deux prénoms qui commencent par les deux mêmes lettres gardent
 * les mêmes deux lettres : la couleur et le dé les départagent.
 */
export function initialsFor(names: string[]): Map<string, string> {
  const byFirst = new Map<string, number>();
  for (const name of names) {
    const first = letters(name, 1);
    byFirst.set(first, (byFirst.get(first) ?? 0) + 1);
  }
  return new Map(
    names.map((name) => [
      normalizePlayerName(name),
      letters(name, (byFirst.get(letters(name, 1)) ?? 0) > 1 ? 2 : 1),
    ]),
  );
}

/** L'initiale de quelqu'un qui n'est pas au carnet : une lettre. */
export function soloInitial(name: string): string {
  return letters(name, 1);
}

/** Ce que l'avatar sait d'un ami du carnet. */
export type PlayerLook = {
  die: number | null;
  color: string | null;
  initial: string;
  /** Le plus de victoires ce mois-ci : il porte la couronne. */
  crown: boolean;
  /** Victoires d'affilée en cours (0 si moins de STREAK_MIN). */
  streak: number;
};

/** À partir de combien de victoires d'affilée on affiche la série. */
export const STREAK_MIN = 3;
/** Il faut au moins ça de victoires dans le mois pour être couronné. */
const CROWN_MIN_WINS = 2;

type Result = { won: boolean; playedAt: Date };

/** Victoires d'affilée en cours : on remonte depuis la dernière partie. */
export function currentStreak(results: Result[]): number {
  const recent = [...results].sort(
    (a, b) => b.playedAt.getTime() - a.playedAt.getTime(),
  );
  let streak = 0;
  for (const r of recent) {
    if (!r.won) break;
    streak++;
  }
  return streak >= STREAK_MIN ? streak : 0;
}

/**
 * Le champion du mois en cours : celui qui a le plus de victoires depuis
 * le 1er, s'il en a au moins deux et s'il est seul en tête. null sinon :
 * une couronne partagée ne distingue personne.
 */
export function monthChampion(
  players: { id: string; results: Result[] }[],
  now: Date,
): string | null {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const wins = players
    .map((p) => ({
      id: p.id,
      wins: p.results.filter((r) => r.won && r.playedAt.getTime() >= start).length,
    }))
    .sort((a, b) => b.wins - a.wins);
  const [first, second] = wins;
  if (!first || first.wins < CROWN_MIN_WINS) return null;
  if (second && second.wins === first.wins) return null;
  return first.id;
}
