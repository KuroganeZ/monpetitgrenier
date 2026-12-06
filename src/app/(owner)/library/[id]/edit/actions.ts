// Server Action pour mettre à jour un jeu existant.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { updateGame } from "@/server/games";
import { gameFormSchema } from "@/lib/validation/game";
import { logger } from "@/lib/logger";

export async function makeUpdateGameAction(gameId: string) {
  return async (
    input: unknown,
  ): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    "use server";

    const session = await auth();
    if (!session?.user?.id) {
      return { ok: false, error: "Non authentifié" };
    }

    const parsed = gameFormSchema.safeParse(input);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return { ok: false, error: firstIssue?.message ?? "Données invalides" };
    }

    try {
      const { id } = await updateGame(gameId, parsed.data, session.user.id);
      // La ludothèque et la fiche affichent ce qui vient de changer.
      revalidatePath("/");
      revalidatePath(`/library/${id}`);
      return { ok: true, id };
    } catch (err) {
      logger.error("updateGameAction", { err });
      return { ok: false, error: "Erreur lors de la mise à jour. Réessaie." };
    }
  };
}
