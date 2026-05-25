// Schéma de validation pour les tags (modèle GameType).
//
// Champs :
//   - name     : 1..50 caractères
//   - category : enum (TYPE / MECHANIC / STYLE / THEME)
//   - emoji    : optionnel, max 8 caractères (laisse la place pour les
//                emoji composés type 👨‍👩‍👧 qui font plusieurs codepoints)

import { z } from "zod";
import { GameTypeCategory } from "@prisma/client";

export const gameTypeCategorySchema = z.enum([
  GameTypeCategory.TYPE,
  GameTypeCategory.MECHANIC,
  GameTypeCategory.STYLE,
  GameTypeCategory.THEME,
]);

export const gameTypeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom est requis")
    .max(50, "50 caractères max"),
  category: gameTypeCategorySchema,
  // Vide en string ("") = pas d'emoji choisi → null à la persistance.
  emoji: z.string().trim().max(8, "8 caractères max"),
});

export type GameTypeFormValues = z.infer<typeof gameTypeFormSchema>;
