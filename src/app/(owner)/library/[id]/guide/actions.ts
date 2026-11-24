// Server Action du guide des règles (propriétaire) : marquer le guide comme
// validé après relecture, ou le repasser en brouillon.
//
// Appelée par un simple <form> (fonctionne sans JavaScript). Liée côté page
// par `.bind(null, gameId)` ; le statut voulu arrive dans le formulaire et
// est validé par Zod.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import { guideStatutSchema } from "@/lib/validation/rules-guide";
import { setRulesGuideStatut } from "@/server/rules-guide";

export async function setRulesGuideStatutAction(
  gameId: string,
  formData: FormData,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  if (typeof gameId !== "string" || gameId.length === 0) return;

  const statut = guideStatutSchema.safeParse(formData.get("statut"));
  if (!statut.success) return;

  try {
    const done = await setRulesGuideStatut(gameId, statut.data);
    if (!done) {
      logger.error("setRulesGuideStatutAction-missing", { gameId });
      return;
    }
  } catch (err) {
    logger.error("setRulesGuideStatutAction", { err });
    return;
  }
  // "layout" : la fiche du jeu ET toutes les pages du guide (/guide/...).
  revalidatePath(`/library/${gameId}`, "layout");
}
