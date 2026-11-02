// Server Actions de la sélection multiple de la ludothèque : appliquer un
// même geste à plusieurs jeux d'un coup. Proposer pour une soirée vit
// avec les autres actions de soirée (proposeGamesAction).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import {
  bulkRatingSchema,
  gameIdsSchema,
  storageLocationSchema,
  typeIdSchema,
} from "@/lib/validation/bulk";
import {
  deleteGames,
  setGamesPlayedBefore,
  setGamesRating,
  setGamesStorage,
  setGamesWishlist,
  setTagOnGames,
  type BulkResult,
} from "@/server/games";

export type BulkActionResult =
  ({ ok: true } & BulkResult) | { ok: false; error: string };

async function runBulk(
  name: string,
  gameIds: string[],
  run: (ids: string[], ownerId: string) => Promise<BulkResult>,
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
    const result = await run(parsed.data, session.user.id);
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

/** Ajoute (add = true) ou retire un tag sur la sélection. */
export async function setTagOnGamesAction(
  gameIds: string[],
  typeId: string,
  add: boolean,
): Promise<BulkActionResult> {
  const tag = typeIdSchema.safeParse(typeId);
  if (!tag.success) {
    return {
      ok: false,
      error: tag.error.issues[0]?.message ?? "Tag invalide.",
    };
  }
  return runBulk("setTagOnGamesAction", gameIds, (ids) =>
    setTagOnGames(ids, tag.data, add === true),
  );
}

/** Range la sélection au même endroit ; vide = retirer le rangement. */
export async function setGamesStorageAction(
  gameIds: string[],
  storageLocation: string,
): Promise<BulkActionResult> {
  const place = storageLocationSchema.safeParse(storageLocation);
  if (!place.success) {
    return {
      ok: false,
      error: place.error.issues[0]?.message ?? "Rangement invalide.",
    };
  }
  return runBulk("setGamesStorageAction", gameIds, (ids) =>
    setGamesStorage(ids, place.data),
  );
}

/** Note perso sur la sélection ; null efface la note. */
export async function setGamesRatingAction(
  gameIds: string[],
  rating: number | null,
): Promise<BulkActionResult> {
  const value = bulkRatingSchema.safeParse(rating);
  if (!value.success) return { ok: false, error: "Note invalide." };
  return runBulk("setGamesRatingAction", gameIds, (ids, ownerId) =>
    setGamesRating(ids, value.data, ownerId),
  );
}

/**
 * Supprime la sélection. Les jeux présents dans une soirée sont gardés
 * (historique), comme pour une suppression à l'unité.
 */
export async function deleteGamesAction(
  gameIds: string[],
): Promise<BulkActionResult> {
  return runBulk("deleteGamesAction", gameIds, (ids) => deleteGames(ids));
}
