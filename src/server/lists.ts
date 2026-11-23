// « Mes listes » : les envies (jeux en wishlist), leur priorité et leur
// prix repéré, et les extensions groupées sous leur jeu de base. SEUL
// module autorisé à toucher Prisma pour ces listes (cf. CLAUDE.md,
// couches). Les prêts ont leur module (loans.ts).
//
// Données : Game (wishlist, parentGameId) et PersonalGameNote
// (priceCents, wishPriority).

import "server-only";
import type { Prisma, WishPriority } from "@prisma/client";
import { db } from "@/lib/db";
import { sortWishes } from "@/lib/wishes";

/** Ce qu'il faut pour afficher une boîte en vignette et y mener. */
const COVER_SELECT = {
  id: true,
  name: true,
  wishlist: true,
  imageUrl: true,
  thumbnailUrl: true,
} satisfies Prisma.GameSelect;

const WISH_SELECT = {
  ...COVER_SELECT,
  minPlayers: true,
  maxPlayers: true,
  durationMin: true,
  durationMax: true,
  createdAt: true,
  parentGame: { select: { id: true, name: true, wishlist: true } },
  personalNote: { select: { priceCents: true, wishPriority: true } },
} satisfies Prisma.GameSelect;

export type Wish = Prisma.GameGetPayload<{ select: typeof WISH_SELECT }>;

/**
 * Les jeux désirés, par priorité (Très envie, Envie, Un jour, puis sans
 * priorité), et à priorité égale du plus récemment ajouté au plus ancien.
 * Tri en JS (sortWishes) : une liste d'envies tient en quelques dizaines
 * de lignes, et l'ordre reste ainsi testé sans base.
 */
export async function listWishes(): Promise<Wish[]> {
  const wishes = await db.game.findMany({
    where: { wishlist: true },
    select: WISH_SELECT,
  });
  return sortWishes(wishes);
}

/**
 * « Priorité et prix » d'une envie. Écrit sur la note perso (créée au
 * besoin) sans toucher à la note ni au commentaire. Renvoie false si le
 * jeu n'est pas (ou plus) en wishlist.
 */
export async function setWishSettings(
  input: {
    gameId: string;
    priority: WishPriority | null;
    priceCents: number | null;
  },
  ownerId: string,
): Promise<boolean> {
  const game = await db.game.findUnique({
    where: { id: input.gameId },
    select: { wishlist: true },
  });
  if (!game?.wishlist) return false;

  const data = { wishPriority: input.priority, priceCents: input.priceCents };
  await db.personalGameNote.upsert({
    where: { gameId: input.gameId },
    update: data,
    create: { ...data, gameId: input.gameId, userId: ownerId },
  });
  return true;
}

const EXTENSION_GROUP_SELECT = {
  ...COVER_SELECT,
  extensions: {
    where: { partedAt: null },
    select: COVER_SELECT,
    orderBy: { name: "asc" },
  },
} satisfies Prisma.GameSelect;

export type ExtensionGroup = Prisma.GameGetPayload<{
  select: typeof EXTENSION_GROUP_SELECT;
}>;

/**
 * Les jeux de base qui ont au moins une extension (possédée ou désirée),
 * chacun avec ses extensions. Un seul niveau : une extension n'a pas
 * d'extensions (règle tenue côté serveur, cf. games.ts).
 */
export async function listExtensionGroups(): Promise<ExtensionGroup[]> {
  return db.game.findMany({
    where: {
      parentGameId: null,
      partedAt: null,
      extensions: { some: { partedAt: null } },
    },
    orderBy: { name: "asc" },
    select: EXTENSION_GROUP_SELECT,
  });
}

/** Les jeux vendus ou donnés, les derniers partis d'abord. */
export async function listPartedGames() {
  const games = await db.game.findMany({
    where: { partedAt: { not: null } },
    orderBy: { partedAt: "desc" },
    select: {
      ...COVER_SELECT,
      partedAt: true,
      _count: { select: { plays: true } },
    },
  });
  // Le filtre ci-dessus garantit la date, ce que le type ne sait pas.
  return games.flatMap((g) =>
    g.partedAt ? [{ ...g, partedAt: g.partedAt }] : [],
  );
}

export type PartedGame = Awaited<ReturnType<typeof listPartedGames>>[number];
