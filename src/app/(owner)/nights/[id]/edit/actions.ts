// Server Action pour éditer une soirée existante.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { nightFormSchema } from "@/lib/validation/night";
import { updateNight } from "@/server/nights";
import { logger } from "@/lib/logger";

async function requireOwnership(nightId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false as const, error: "Non authentifié." };
  }
  const night = await db.night.findUnique({
    where: { id: nightId },
    select: { ownerId: true },
  });
  if (!night) {
    return { ok: false as const, error: "Soirée introuvable." };
  }
  if (night.ownerId !== session.user.id) {
    return { ok: false as const, error: "Tu n'es pas propriétaire." };
  }
  return { ok: true as const };
}

export async function makeUpdateNightAction(nightId: string) {
  return async (
    input: unknown,
  ): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    "use server";

    const auth = await requireOwnership(nightId);
    if (!auth.ok) return auth;

    const parsed = nightFormSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Données invalides",
      };
    }

    try {
      const { id } = await updateNight(nightId, parsed.data);
      revalidatePath("/nights");
      revalidatePath(`/nights/${id}`);
      return { ok: true, id };
    } catch (err) {
      logger.error("updateNightAction", { err });
      return { ok: false, error: "Erreur lors de la mise à jour." };
    }
  };
}
