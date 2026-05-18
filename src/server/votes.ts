// Accès serveur aux votes (approval voting : 0..N votes par participant).

import "server-only";
import { db } from "@/lib/db";

type ToggleResult = "created" | "removed" | "wrong-night";

/**
 * Bascule le vote : si existe -> supprime, sinon -> crée.
 * Garde d'intégrité : refuse si le NightGame n'appartient pas à la soirée attendue.
 */
export async function toggleVote(
  participantId: string,
  nightGameId: string,
  expectedNightId: string,
): Promise<ToggleResult> {
  const nightGame = await db.nightGame.findUnique({
    where: { id: nightGameId },
    select: { nightId: true },
  });
  if (!nightGame || nightGame.nightId !== expectedNightId) {
    return "wrong-night";
  }

  const existing = await db.vote.findUnique({
    where: {
      nightGameId_participantId: { nightGameId, participantId },
    },
    select: { id: true },
  });

  if (existing) {
    await db.vote.delete({ where: { id: existing.id } });
    return "removed";
  }

  await db.vote.create({
    data: { nightGameId, participantId },
  });
  return "created";
}
