// Accès serveur aux aides de jeu (PlayerAid). Seul module autorisé à
// toucher Prisma pour cette entité.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getPlayerAidMock } from "@/lib/player-aid/mocks";
import { playerAidSchema, type PlayerAid } from "@/lib/validation/player-aid";

/**
 * Aide d'un jeu : DB d'abord (contenu Json validé par Zod), sinon fallback
 * sur le mock par slug (transition slice 1 → 2 sans régression). Un contenu
 * stocké corrompu est ignoré silencieusement plutôt que de casser la page.
 */
export async function getPlayerAid(game: {
  id: string;
  slug: string;
}): Promise<PlayerAid | null> {
  const row = await db.playerAid.findUnique({
    where: { gameId: game.id },
    select: { content: true },
  });
  if (row) {
    const parsed = playerAidSchema.safeParse(row.content);
    if (parsed.success) return parsed.data;
  }
  return getPlayerAidMock(game);
}

/** Upsert de l'aide d'un jeu. Le contenu doit être déjà validé (Zod) par
 *  l'appelant (Server Action). */
export async function savePlayerAid(
  gameId: string,
  content: PlayerAid,
): Promise<void> {
  const json = content as unknown as Prisma.InputJsonValue;
  await db.playerAid.upsert({
    where: { gameId },
    create: { gameId, content: json },
    update: { content: json },
  });
}
