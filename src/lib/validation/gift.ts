// Schémas Zod de la liste de cadeaux (/cadeaux/[code]), côté proche.

import { z } from "zod";

export const reserveGiftSchema = z.object({
  gameId: z.string().min(1).max(50),
  name: z
    .string()
    .trim()
    .min(1, "Ton prénom est requis")
    .max(30, "30 caractères max"),
});

export type ReserveGiftInput = z.infer<typeof reserveGiftSchema>;

export const cancelGiftSchema = z.object({
  gameId: z.string().min(1).max(50),
});
