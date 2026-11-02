// Server Actions de la sélection multiple de la ludothèque : appliquer un
// même geste à plusieurs jeux d'un coup. Proposer pour une soirée vit
// avec les autres actions de soirée (proposeGamesAction).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import { gameIdsSchema } from "@/lib/validation/bulk";
import {
  setGamesPlayedBefore,
  setGamesWishlist,
  type BulkResult,
} from "@/server/games";

export type BulkActionResult =
  ({ ok: true } & BulkResult) | { ok: false; error: string };

async function runBulk(
  name: string,
  gameIds: string[],
  run: (ids: string[]) => Promise<BulkResult>,
): Promise<BulkActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = gameIdsSchema.safeParse(gameIds);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Sélection invalide.",
    };
  }

  try {
    const result = await run(parsed.data);
    // Les jeux changent de statut ou d'étiquette : l'accueil, les listes
    // et leurs fiches sont concernés.
    revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (err) {
    logger.error(name, { err });
    return { ok: false, error: "Erreur, rien n'a été modifié. Réessaie." };
  }
}

/** « Déjà joué » (true) ou « Jamais joué » (false) sur la sélection. */
export async function setGamesPlayedBeforeAction(
  gameIds: string[],
  playedBefore: boolean,
): Promise<BulkActionResult> {
  return runBulk("setGamesPlayedBeforeAction", gameIds, (ids) =>
    setGamesPlayedBefore(ids, playedBefore === true),
  );
}

/** Passe la sélection en wishlist (true) ou en collection (false). */
export async function setGamesWishlistAction(
  gameIds: string[],
  wishlist: boolean,
): Promise<BulkActionResult> {
  return runBulk("setGamesWishlistAction", gameIds, (ids) =>
    setGamesWishlist(ids, wishlist === true),
  );
}
