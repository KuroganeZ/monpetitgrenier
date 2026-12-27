// Server Actions du guide des règles (propriétaire) : import et suppression.
//
// Le formulaire valide déjà le fichier dans le navigateur (aperçu), mais on
// REVALIDE ici : la frontière de confiance est le serveur.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import { rulesGuideImportSchema } from "@/lib/validation/rules-guide";
import { formatGuideIssues } from "@/lib/rules-guide/import-errors";
import { deleteRulesGuide, saveRulesGuide, RulesGuideLearningConflict } from "@/server/rules-guide";

type Result = { ok: true } | { ok: false; error: string };

export async function importRulesGuideAction(
  gameId: string,
  payload: unknown,
): Promise<Result> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide" };
  }

  const parsed = rulesGuideImportSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatGuideIssues(parsed.error.issues, payload, 1)[0] ?? "Guide invalide",
    };
  }

  try {
    await saveRulesGuide(gameId, parsed.data);
    // "layout" : la fiche ET toutes les pages du guide (/guide/...).
    revalidatePath(`/library/${gameId}`, "layout");
    return { ok: true };
  } catch (err) {
    logger.error("importRulesGuideAction", { err });
    return { ok: false, error: err instanceof RulesGuideLearningConflict ? err.message : "Enregistrement impossible. Réessaie." };
  }
}

export async function deleteRulesGuideAction(gameId: string): Promise<Result> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };
  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide" };
  }
  try {
    await deleteRulesGuide(gameId);
    revalidatePath(`/library/${gameId}`, "layout");
    return { ok: true };
  } catch (err) {
    logger.error("deleteRulesGuideAction", { err });
    return { ok: false, error: "Suppression impossible. Réessaie." };
  }
}
