// Server Actions au niveau d'un jeu (détail).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { deleteGame } from "@/server/games";

export async function deleteGameAction(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "Non authentifié" };
  }

  try {
    const result = await deleteGame(id);
    if (result.ok) {
      revalidatePath("/library");
    }
    return result;
  } catch (err) {
    console.error("[deleteGameAction]", err);
    const detail =
      err instanceof Error
        ? `${err.name}: ${err.message}`
        : "erreur inconnue";
    return {
      ok: false,
      reason: `Erreur lors de la suppression — ${detail}`,
    };
  }
}
