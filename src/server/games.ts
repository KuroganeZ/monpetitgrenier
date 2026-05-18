// Accès serveur aux jeux. SEUL module autorisé à toucher Prisma pour les jeux.
// Les Server Components / Server Actions appellent ces fonctions.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type GameWithNote = Prisma.GameGetPayload<{
  include: { personalNote: true };
}>;

export async function listGames(): Promise<GameWithNote[]> {
  return db.game.findMany({
    orderBy: { name: "asc" },
    include: { personalNote: true },
  });
}

export async function getGameById(id: string): Promise<GameWithNote | null> {
  return db.game.findUnique({
    where: { id },
    include: { personalNote: true },
  });
}
