// Envies (Mes listes → Envies) : priorité, ordre de la liste et prix
// repéré. Logique pure, testée dans wishes.test.ts.
//
// Le prix repéré n'a pas de champ à lui : c'est PersonalGameNote.priceCents,
// le même que le prix d'achat. « Je l'ai ! » le garde tel quel.

import type { WishPriority } from "@prisma/client";

/** Dans l'ordre d'affichage, de la plus forte envie à la plus lointaine.
 *  Recopié de l'enum Prisma plutôt qu'importé : ce fichier sert aussi
 *  côté navigateur (dialogue « Priorité et prix »). */
export const WISH_PRIORITIES = ["HIGH", "MEDIUM", "LOW"] as const satisfies
  readonly WishPriority[];

export const WISH_PRIORITY_LABELS: Record<WishPriority, string> = {
  HIGH: "Très envie",
  MEDIUM: "Envie",
  LOW: "Un jour",
};

type SortableWish = {
  name: string;
  createdAt: Date;
  personalNote: { wishPriority: WishPriority | null } | null;
};

/** Rang d'une priorité : 0 pour « Très envie »… et les envies pas encore
 *  classées après toutes les autres. */
function priorityRank(priority: WishPriority | null | undefined): number {
  return priority ? WISH_PRIORITIES.indexOf(priority) : WISH_PRIORITIES.length;
}

/**
 * Ordre de la liste : Très envie, Envie, Un jour, puis les envies sans
 * priorité. À priorité égale, la plus récemment ajoutée d'abord (c'est
 * celle qu'on a le plus en tête), puis par nom. Renvoie une copie.
 */
export function sortWishes<T extends SortableWish>(wishes: T[]): T[] {
  return [...wishes].sort(
    (a, b) =>
      priorityRank(a.personalNote?.wishPriority) -
        priorityRank(b.personalNote?.wishPriority) ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      a.name.localeCompare(b.name, "fr"),
  );
}

/**
 * Prix tapé en euros → centimes. Tolérant sur la forme : « 54,90 »,
 * « 54.9 », « 54 € ». Chaîne vide → null (pas de prix).
 * Illisible ou négatif → NaN : au schéma de le refuser.
 */
export function parsePriceInput(input: string): number | null {
  // Espaces ordinaires, insécables (celles que met Intl) et symbole €.
  const cleaned = input.replace(/[\s  €]/g, "").replace(",", ".");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  // Math.round évite les 5489.999999 du binaire.
  return Math.round(Number(cleaned) * 100);
}

/** Valeur de départ du champ prix : 5490 → « 54,90 », 4000 → « 40 ». */
export function formatPriceInput(cents: number | null): string {
  if (cents == null) return "";
  const euros = (cents / 100).toFixed(2).replace(".", ",");
  return euros.endsWith(",00") ? euros.slice(0, -3) : euros;
}
