// « Qui connaît déjà ? » : un invité coche « Je connais les règles » sur
// un jeu proposé, pour que l'hôte sache qui l'aidera à l'expliquer.
//
// Même mécanique qu'un vote (bascule, une ligne par couple jeu/invité),
// recopiée plutôt que factorisée : deux occurrences seulement.

import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type ToggleResult = "created" | "removed" | "wrong-night";

/**
 * Bascule « je connais » : si la ligne existe on la retire, sinon on la crée.
 * Refuse un jeu qui n'est pas de la soirée attendue. Un double clic
 * concurrent (P2002 / P2025) aboutit au même état final : on l'absorbe.
 */
export async function toggleKnown(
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

  const existing = await db.nightGameKnown.findUnique({
    where: { nightGameId_participantId: { nightGameId, participantId } },
    select: { id: true },
  });

  try {
    if (existing) {
      await db.nightGameKnown.delete({ where: { id: existing.id } });
      return "removed";
    }
    await db.nightGameKnown.create({ data: { nightGameId, participantId } });
    return "created";
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (existing && err.code === "P2025") return "removed";
      if (!existing && err.code === "P2002") return "created";
    }
    throw err;
  }
}
