// Server Actions de l'édition d'une aide de jeu (owner) : enregistrer,
// retirer un livret, faire rédiger un brouillon par le bot.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { playerAidSchema, type PlayerAid } from "@/lib/validation/player-aid";
import { rulebookIdSchema } from "@/lib/validation/rulebook";
import { savePlayerAid } from "@/server/player-aid";
import { deleteRulebook } from "@/server/rulebooks";
import { draftPlayerAid, type AidDraftResult } from "@/server/rules-bot";
import { isAidCardId } from "@/lib/aid-draft";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";

type SaveResult = { ok: true } | { ok: false; error: string };

export async function savePlayerAidAction(
  gameId: string,
  payload: PlayerAid,
): Promise<SaveResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide" };
  }

  const parsed = playerAidSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides",
    };
  }

  try {
    await savePlayerAid(gameId, parsed.data);
    revalidatePath(`/library/${gameId}`);
    return { ok: true };
  } catch (err) {
    logger.error("savePlayerAidAction", { err });
    return { ok: false, error: "Enregistrement impossible. Réessaie." };
  }
}

/** Retire un livret de règles : sa fiche et son fichier. */
export async function deleteRulebookAction(
  input: unknown,
): Promise<SaveResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  const parsed = rulebookIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Livret invalide." };

  try {
    const deleted = await deleteRulebook(parsed.data);
    if (!deleted) return { ok: false, error: "Ce livret n'existe plus." };
    revalidatePath(`/library/${deleted.gameId}`);
    revalidatePath(`/library/${deleted.gameId}/aid/edit`);
    return { ok: true };
  } catch (err) {
    logger.error("deleteRulebookAction", { err });
    return { ok: false, error: "Erreur lors du retrait. Réessaie." };
  }
}

/**
 * Fait rédiger un brouillon d'aide de jeu par le bot, d'après les livrets
 * du jeu (ou sa vidéo de règles) — ou une seule fiche, avec `card`. Rien
 * n'est enregistré : le brouillon
 * remplit l'éditeur. Réservé au propriétaire, avec un quota maison pour ne
 * pas vider le quota gratuit du fournisseur.
 */
export async function draftPlayerAidAction(
  gameId: string,
  card?: string,
): Promise<AidDraftResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide" };
  }
  if (card !== undefined && !isAidCardId(card)) {
    return { ok: false, error: "Fiche invalide" };
  }
  const rl = checkRateLimit("bot-brouillon", { limit: 3, windowMs: 60_000 });
  if (!rl.allowed) {
    return { ok: false, error: "Doucement : 3 brouillons par minute au plus." };
  }
  return draftPlayerAid(gameId, card);
}
