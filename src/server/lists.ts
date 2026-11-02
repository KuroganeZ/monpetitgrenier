// Lectures de « Mes listes » : les envies (jeux en wishlist) et les
// extensions groupées sous leur jeu de base. SEUL module autorisé à toucher
// Prisma pour ces listes (cf. CLAUDE.md, couches).
//
// Pas de nouvelle donnée ici : tout existe déjà sur Game (wishlist,
// parentGameId) et PersonalGameNote (priceCents). Les prêts viendront avec
// leur propre migration.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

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
  personalNote: { select: { priceCents: true } },
} satisfies Prisma.GameSelect;

export type Wish = Prisma.GameGetPayload<{ select: typeof WISH_SELECT }>;

/**
 * Les jeux désirés, du plus récemment ajouté au plus ancien : ce qu'on
 * vient de repérer est ce qu'on a le plus en tête.
 */
export async function listWishes(): Promise<Wish[]> {
  return db.game.findMany({
    where: { wishlist: true },
    orderBy: [{ createdAt: "desc" }, { name: "asc" }],
    select: WISH_SELECT,
  });
}

const EXTENSION_GROUP_SELECT = {
  ...COVER_SELECT,
  extensions: { select: COVER_SELECT, orderBy: { name: "asc" } },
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
    where: { parentGameId: null, extensions: { some: {} } },
    orderBy: { name: "asc" },
    select: EXTENSION_GROUP_SELECT,
  });
}
