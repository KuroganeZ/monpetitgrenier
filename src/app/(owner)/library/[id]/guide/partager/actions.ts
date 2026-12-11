// Server Actions du lien invité d'un guide (propriétaire) : valider les
// étapes gardées par l'hôte (et ouvrir le lien), renouveler ou couper le lien.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import { guestEtapesSchema } from "@/lib/validation/guide-share";
import { shareScope } from "@/lib/rules-guide/premiere-partie";
import { getRulesGuide } from "@/server/rules-guide";
import {
  disableGuestGuideShare,
  renewGuestGuideCode,
  saveGuestGuideShare,
} from "@/server/guide-share";

/** Formulaire des étapes (sans JavaScript) : on revient sur la page. */
export async function saveGuestGuideAction(gameId: string, formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  const page = `/library/${gameId}/guide/partager`;

  const parsed = guestEtapesSchema.safeParse(formData.getAll("etape"));
  if (!parsed.success) redirect(`${page}?erreur=vide`);

  const stored = await getRulesGuide(gameId);
  const scope = stored ? shareScope(stored.guide) : null;
  const known = new Set(scope?.etapes.map((e) => e.id) ?? []);
  const etapes = parsed.data.filter((id) => known.has(id));
  if (etapes.length === 0) redirect(`${page}?erreur=vide`);

  try {
    await saveGuestGuideShare(gameId, etapes);
  } catch (err) {
    logger.error("saveGuestGuideAction", { err });
    redirect(`${page}?erreur=enregistrement`);
  }
  revalidatePath(page);
  redirect(`${page}?ok=1`);
}

export async function renewGuestGuideAction(
  gameId: string,
): Promise<{ ok: true; shareCode: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié." };
  try {
    const shareCode = await renewGuestGuideCode(gameId);
    revalidatePath(`/library/${gameId}/guide/partager`);
    return { ok: true, shareCode };
  } catch (err) {
    logger.error("renewGuestGuideAction", { err });
    return { ok: false, error: "Le lien n'a pas pu être renouvelé." };
  }
}

export async function disableGuestGuideAction(
  gameId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié." };
  try {
    await disableGuestGuideShare(gameId);
    revalidatePath(`/library/${gameId}/guide/partager`);
    return { ok: true };
  } catch (err) {
    logger.error("disableGuestGuideAction", { err });
    return { ok: false, error: "Le lien n'a pas pu être coupé." };
  }
}
