// Server Actions de la page des livrets (owner) : retirer un livret.
// L'envoi passe par la route POST /livrets (fichiers de plusieurs Mo).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { rulebookIdSchema } from "@/lib/validation/rulebook";
import { deleteRulebook } from "@/server/rulebooks";
import { logger } from "@/lib/logger";

type SaveResult = { ok: true } | { ok: false; error: string };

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
    revalidatePath(`/library/${deleted.gameId}/livrets`);
    return { ok: true };
  } catch (err) {
    logger.error("deleteRulebookAction", { err });
    return { ok: false, error: "Erreur lors du retrait. Réessaie." };
  }
}
