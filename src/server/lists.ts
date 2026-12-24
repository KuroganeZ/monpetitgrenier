// « Mes listes » : les extensions groupées sous leur jeu de base et les
// jeux partis. SEUL module autorisé à toucher Prisma pour ces listes (cf.
// CLAUDE.md, couches). Les prêts ont leur module (loans.ts).

import "server-only";
import { journalKey } from "@/lib/play-journal";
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

export function wishes(userId: string) {
  return db.wish.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}

export function saveWish(userId: string, title: string, client: Prisma.TransactionClient = db) {
  const key = journalKey(title);
  return client.wish.upsert({
    where: { userId_key: { userId, key } },
    create: { userId, key, title }, update: {},
  });
}

export function removeWish(userId: string, id: string) {
  return db.wish.deleteMany({ where: { userId, id } });
}

export function ownedBoxes() {
  return db.game.findMany({
    where: { partedAt: null, journalKey: null, parentGameId: null },
    select: { id: true, name: true, createdAt: true, publisher: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function journalLinks() {
  const rows = await db.game.findMany({
    where: { journalKey: { not: null }, OR: [{ plays: { some: {} } }, { originalPlays: { some: {} } }] },
    select: {
      id: true, name: true, _count: { select: { plays: true } },
      originalPlays: { select: { game: { select: { id: true, name: true } } } },
    },
    orderBy: { name: "asc" },
  });
  return rows.map(row => {
    const linked = new Map<string, { id: string; name: string; count: number }>();
    for (const { game } of row.originalPlays) {
      const item = linked.get(game.id) ?? { ...game, count: 0 };
      item.count++;
      linked.set(game.id, item);
    }
    return { id: row.id, name: row.name, count: row._count.plays, linked: [...linked.values()] };
  });
}

// On déplace les parties elles-mêmes. Les scores et souvenirs gardent leurs identifiants.
export function moveJournal(source: string, target: string, undo: boolean, expected: number) {
  return db.$transaction(async tx => {
    const origin = await tx.game.findFirst({
      where: { id: source, journalKey: { not: null }, partedAt: { not: null } },
      select: { id: true },
    });
    const box = await tx.game.findFirst({
      where: { id: target, journalKey: null, ...(undo ? {} : { partedAt: null, parentGameId: null }) },
      select: { id: true },
    });
    if (!origin || !box) return false;
    const where = {
      gameId: undo ? target : source, originalGameId: undo ? source : null, nightId: null,
    };
    if (await tx.play.count({ where }) !== expected) return false;
    const result = await tx.play.updateMany({
      where, data: { gameId: undo ? source : target, originalGameId: undo ? null : source },
    });
    if (result.count !== expected) throw new Error("Journal modifié");
    return true;
  }, { isolationLevel: "Serializable" });
}
