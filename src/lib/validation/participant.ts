// Schémas Zod pour les actions côté invité.

import { z } from "zod";

export const joinNightSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Ton prénom est requis")
    .max(30, "30 caractères max"),
});

export type JoinNightInput = z.infer<typeof joinNightSchema>;
