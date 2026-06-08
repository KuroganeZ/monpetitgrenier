// Server Action pour créer une soirée.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { nightFormSchema } from "@/lib/validation/night";
import { createNight } from "@/server/nights";
import { logger } from "@/lib/logger";

export async function createNightAction(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = nightFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides",
    };
  }

  try {
    const { id } = await createNight(parsed.data, session.user.id);
    revalidatePath("/nights");
    return { ok: true, id };
  } catch (err) {
    logger.error("createNightAction", { err });
    return { ok: false, error: "Erreur lors de la création. Réessaie." };
  }
}
