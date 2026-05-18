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

export const setRsvpSchema = z.object({
  rsvp: z.enum(["YES", "NO", "MAYBE"]),
});

export type SetRsvpInput = z.infer<typeof setRsvpSchema>;

export const setAlternativeDateSchema = z.object({
  isoDate: z.union([z.string().min(1), z.null()]),
});

export type SetAlternativeDateInput = z.infer<typeof setAlternativeDateSchema>;
