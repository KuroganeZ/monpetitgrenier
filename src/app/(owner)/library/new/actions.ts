// Server Action pour créer un jeu depuis le formulaire client.
//
// Pipeline :
//   1. Auth check (refus si pas de session)
//   2. Validation Zod (défense en profondeur — le client valide aussi)
//   3. Insertion en DB via server/games.createGame()
//   4. Invalidation du cache /library
//   5. Retour structuré { ok, id } | { ok, error }

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { BggAuthError, getGameDetails } from "@/lib/bgg";
import { createGame, createGameFromBgg } from "@/server/games";
import { gameFormSchema } from "@/lib/validation/game";
import { logger } from "@/lib/logger";

export async function createGameAction(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = gameFormSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Données invalides",
    };
  }

  try {
    const { id } = await createGame(parsed.data, session.user.id);
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true, id };
  } catch (err) {
    logger.error("createGameAction", { err });
    return {
      ok: false,
      error: "Erreur lors de l'enregistrement. Réessaie.",
    };
  }
}

export async function importFromBggAction(
  bggId: number,
  options: { wishlist?: boolean } = {},
):
  Promise<
    | { ok: true; id: string; wishlist: boolean }
    | { ok: false; error: string; existingId?: string }
  > {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  if (!Number.isInteger(bggId) || bggId <= 0) {
    return { ok: false, error: "ID BGG invalide" };
  }

  // Dédup : si on l'a déjà importé, on retourne l'existant.
  const existing = await db.game.findUnique({
    where: { bggId },
    select: { id: true, name: true },
  });
  if (existing) {
    return {
      ok: false,
      error: `« ${existing.name} » est déjà dans ta bibliothèque.`,
      existingId: existing.id,
    };
  }

  try {
    const details = await getGameDetails(bggId);
    if (!details || !details.name) {
      return { ok: false, error: "Jeu introuvable sur BGG." };
    }
    const wishlist = options.wishlist === true;
    const { id } = await createGameFromBgg(details, { wishlist });
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true, id, wishlist };
  } catch (err) {
    if (err instanceof BggAuthError) {
      return { ok: false, error: err.message };
    }
    logger.error("importFromBggAction", { err });
    return {
      ok: false,
      error: "Erreur lors de l'import depuis BGG. Réessaie.",
    };
  }
}
