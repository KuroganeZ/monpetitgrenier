// Validation de « Priorité et prix » d'une envie (Mes listes → Envies et
// fiche wishlist).
//
// Le prix arrive tel que tapé (« 54,90 ») : le schéma vérifie qu'il se
// lit, le serveur le convertit en centimes avec parsePriceInput. Même
// plafond que le prix du formulaire de jeu (validation/game.ts).

import { z } from "zod";
import { WISH_PRIORITIES, parsePriceInput } from "@/lib/wishes";

const MAX_PRICE_CENTS = 100_000;

export const wishSettingsSchema = z.object({
  gameId: z.string().min(1),
  // null = pas encore classée.
  priority: z.enum(WISH_PRIORITIES).nullable(),
  price: z
    .string()
    .max(20, "Trop long")
    .refine(
      (s) => !Number.isNaN(parsePriceInput(s)),
      "Un prix en euros, par exemple 54,90",
    )
    .refine((s) => (parsePriceInput(s) ?? 0) <= MAX_PRICE_CENTS, "≤ 1000 €"),
});

export type WishSettingsInput = z.infer<typeof wishSettingsSchema>;
