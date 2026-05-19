// Accès serveur aux types de jeux. Seul module autorisé à toucher Prisma pour GameType.

import "server-only";
import { db } from "@/lib/db";

export type GameTypeWithCount = {
  id: string;
  name: string;
  gameCount: number;
};

export async function listGameTypes(): Promise<GameTypeWithCount[]> {
  const rows = await db.gameType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { games: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    gameCount: r._count.games,
  }));
}

export async function getGameTypeByName(name: string) {
  return db.gameType.findUnique({ where: { name } });
}

export async function createGameType(name: string): Promise<{ id: string }> {
  const created = await db.gameType.create({
    data: { name },
    select: { id: true },
  });
  return created;
}

export async function updateGameType(
  id: string,
  name: string,
): Promise<void> {
  await db.gameType.update({
    where: { id },
    data: { name },
  });
}

/**
 * Supprime un type. Les Game qui le référencent ont leur typeId mis à null
 * automatiquement (onDelete: SetNull).
 */
export async function deleteGameType(id: string): Promise<void> {
  await db.gameType.delete({ where: { id } });
}
