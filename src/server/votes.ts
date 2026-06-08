// Accès serveur aux votes (approval voting : 0..N votes par participant).

import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type ToggleResult = "created" | "removed" | "wrong-night";

/**
 * Bascule le vote : si existe -> supprime, sinon -> crée.
 *
 * Garde d'intégrité : refuse si le NightGame n'appartient pas à la soirée
 * attendue.
 *
 * Idempotence sous concurrence : le check-then-act (findUnique puis
 * create/delete) peut subir une course si l'invité double-clique vite ou
 * agit depuis deux onglets. La contrainte unique (nightGameId, participantId)
 * protège l'intégrité ; ici on absorbe en plus les erreurs de course pour
 * renvoyer un résultat cohérent au lieu d'une fausse erreur :
 *   - P2002 (déjà créé par un appel concurrent)  → état final "voté".
 *   - P2025 (déjà supprimé par un appel concurrent) → état final "retiré".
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

  const result: ToggleResult = existing ? "removed" : "created";

  try {
    if (existing) {
      await db.vote.delete({ where: { id: existing.id } });
    } else {
      await db.vote.create({ data: { nightGameId, participantId } });
    }
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      // Course concurrente : l'état final visé est déjà atteint → idempotent.
      if (existing && err.code === "P2025") return "removed";
      if (!existing && err.code === "P2002") return "created";
    }
    throw err;
  }

  // lastSeenAt = activité de l'invité. Best-effort, hors du chemin critique :
  // une éventuelle erreur ici ne doit pas faire échouer le vote déjà appliqué.
  try {
    await db.participant.update({
      where: { id: participantId },
      data: { lastSeenAt: new Date() },
    });
  } catch {
    // ignoré : timestamp d'activité, pas critique.
  }

  return result;
}
