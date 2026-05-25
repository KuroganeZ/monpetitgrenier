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

  // Toute action de vote touche aussi lastSeenAt du participant.
  // Atomique avec le toggle pour rester cohérent.
  if (existing) {
    await db.$transaction([
      db.vote.delete({ where: { id: existing.id } }),
      db.participant.update({
        where: { id: participantId },
        data: { lastSeenAt: new Date() },
      }),
    ]);
    return "removed";
  }

  await db.$transaction([
    db.vote.create({ data: { nightGameId, participantId } }),
    db.participant.update({
      where: { id: participantId },
      data: { lastSeenAt: new Date() },
    }),
  ]);
  return "created";
}
