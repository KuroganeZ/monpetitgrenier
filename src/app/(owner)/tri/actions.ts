"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { gameRatingSchema } from "@/lib/validation/game";
import { logger } from "@/lib/logger";
import { setSessionRatingIfUnchanged } from "@/server/games";

const sessionRatingSchema = gameRatingSchema.extend({ expectedRating: gameRatingSchema.shape.rating })
  .refine(({ rating, expectedRating }) => (rating === null) !== (expectedRating === null));

/** Ne s'applique qu'à un jeu non noté ou à l'annulation d'une note que la
 * séance vient elle-même d'enregistrer : aucune modification concurrente
 * ne doit être écrasée. Les autres actions de notation restent inchangées. */
export async function setSessionRatingAction(
  gameId: string,
  rating: number | null,
  expectedRating: number | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  const parsed = sessionRatingSchema.safeParse({ gameId, rating, expectedRating });
  if (!parsed.success) return { ok: false, error: "Note invalide." };
  try {
    const { gameId, rating, expectedRating } = parsed.data;
    const changed = await setSessionRatingIfUnchanged(gameId, expectedRating, rating, session.user.id);
    if (!changed) return { ok: false, error: "La note a changé depuis un autre écran. Rien n’a été modifié. Recharge la séance pour retrouver les notes actuelles." };
    revalidatePath(`/library/${gameId}`);
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    logger.error("setSessionRatingAction", { err });
    return { ok: false, error: "Impossible de confirmer la modification de la note. Réessaie." };
  }
}
