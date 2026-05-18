// Accès serveur aux jeux. SEUL module autorisé à toucher Prisma pour les jeux.
//
// Convention :
//   - Fonctions read-only ici (listGames, getGameById)
//   - Fonctions write ici aussi (createGame), mais appelées UNIQUEMENT depuis
//     une Server Action (qui fait l'auth check et la validation).

import "server-only";
import type { Prisma } from "@prisma/client";
import { GameSource } from "@prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { normalizeForDb, type GameFormValues } from "@/lib/validation/game";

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

/** Trouve un slug libre en suffixant -2, -3, ... si besoin. */
async function findFreeSlug(base: string): Promise<string> {
  let candidate = base;
  let suffix = 2;
  while (
    await db.game.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

/**
 * Crée un jeu (manuel) et éventuellement une note personnelle associée.
 * À appeler depuis une Server Action qui a déjà fait l'auth + validation.
 */
export async function createGame(
  input: GameFormValues,
  ownerId: string,
): Promise<{ id: string }> {
  const data = normalizeForDb(input);
  const slug = await findFreeSlug(slugify(data.name));

  const hasNote = data.rating != null || data.comment != null;

  const created = await db.$transaction(async (tx) => {
    const game = await tx.game.create({
      data: {
        name: data.name,
        slug,
        source: GameSource.MANUAL,
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        durationMin: data.durationMin,
        durationMax: data.durationMax,
        complexity: data.complexity,
        minAge: data.minAge,
        description: data.description,
        publisher: data.publisher,
        designer: data.designer,
      },
      select: { id: true },
    });

    if (hasNote) {
      await tx.personalGameNote.create({
        data: {
          userId: ownerId,
          gameId: game.id,
          rating: data.rating,
          comment: data.comment,
        },
      });
    }

    return game;
  });

  return { id: created.id };
}
