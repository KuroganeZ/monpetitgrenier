"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { gameFocusSchema } from "@/lib/validation/game-focus";
import { logger } from "@/lib/logger";
import { setGameFocus } from "@/server/game-focus";

export async function setGameFocusAction(input: unknown) {
  const session = await auth();
  if (!session?.user?.id) return { ok: false as const, error: "Non authentifié." };
  const parsed = gameFocusSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Intention invalide." };
  try {
    const { gameId, intent, active } = parsed.data;
    const focus = await setGameFocus(session.user.id, gameId, intent, active);
    revalidatePath("/");
    revalidatePath(`/library/${gameId}`);
    return { ok: true as const, focus };
  } catch (err) {
    logger.error("setGameFocusAction", { err });
    return { ok: false as const, error: "La sélection n’a pas été enregistrée. Réessaie." };
  }
}
