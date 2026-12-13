// « Mes listes » : les extensions groupées sous leur jeu de base et les
// jeux partis. SEUL module autorisé à toucher Prisma pour ces listes (cf.
// CLAUDE.md, couches). Les prêts ont leur module (loans.ts).

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Ce qu'il faut pour afficher une boîte en vignette et y mener. */
const COVER_SELECT = {
  id: true,
  name: true,
  imageUrl: true,
  thumbnailUrl: true,
} satisfies Prisma.GameSelect;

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
 * Les jeux de base qui ont au moins une extension,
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
    where: { journalKey: null, partedAt: { not: null } },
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
