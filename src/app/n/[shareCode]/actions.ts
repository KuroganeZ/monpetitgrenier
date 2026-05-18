// Server Actions côté invité (page publique /n/[shareCode]).

"use server";

import { revalidatePath } from "next/cache";
import { joinNightSchema } from "@/lib/validation/participant";
import { setParticipantCookieValue } from "@/lib/participant-cookie";
import { getNightByShareCode } from "@/server/nights";
import { createParticipant } from "@/server/participants";

export async function joinNightAction(
  shareCode: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = joinNightSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prénom invalide",
    };
  }

  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }

  if (night.date.getTime() < Date.now()) {
    return { ok: false, error: "Cette soirée est déjà passée." };
  }

  try {
    const { cookieId } = await createParticipant(night.id, parsed.data.name);
    await setParticipantCookieValue(shareCode, cookieId);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    console.error("[joinNightAction]", err);
    return { ok: false, error: "Erreur lors de la connexion. Réessaie." };
  }
}
