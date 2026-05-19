// Schéma de validation pour les types de jeu (modèle GameType).

import { z } from "zod";

export const gameTypeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom est requis")
    .max(50, "50 caractères max"),
});

export type GameTypeFormValues = z.infer<typeof gameTypeFormSchema>;
