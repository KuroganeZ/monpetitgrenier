// Server Actions de « Mes listes ».
//
// setWishSettingsAction sert aussi la fiche wishlist (/wishlist/[id]),
// qui ouvre le même dialogue « Priorité et prix ».

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { setWishSettings } from "@/server/lists";
import { wishSettingsSchema } from "@/lib/validation/wish";
import { parsePriceInput } from "@/lib/wishes";
import { logger } from "@/lib/logger";

/** Règle la priorité et le prix repéré d'une envie. */
export async function setWishSettingsAction(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = wishSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Saisie invalide.",
    };
  }

  try {
    const { gameId, priority, price } = parsed.data;
    const ok = await setWishSettings(
      { gameId, priority, priceCents: parsePriceInput(price) },
      session.user.id,
    );
    if (!ok) {
      return { ok: false, error: "Ce jeu n'est plus dans tes envies." };
    }
    // Le prix s'affiche aussi sur la fiche et dans la ludothèque.
    revalidatePath("/listes");
    revalidatePath("/wishlist");
    revalidatePath(`/wishlist/${gameId}`);
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    logger.error("setWishSettingsAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}
