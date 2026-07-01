// Server Action : enregistre l'aide de jeu d'un jeu (owner).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { playerAidSchema, type PlayerAid } from "@/lib/validation/player-aid";
import { savePlayerAid } from "@/server/player-aid";
import { logger } from "@/lib/logger";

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
