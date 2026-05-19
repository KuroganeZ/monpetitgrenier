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

// Contributions optionnelles d'un invité : un jeu qu'il propose d'apporter,
// de la nourriture, de la boisson. Champs texte libre, "" = pas rempli
// (converti en null à l'insertion).
export const setContributionsSchema = z.object({
  proposedGameName: z.string().trim().max(80, "80 caractères max"),
  foodContribution: z.string().trim().max(200, "200 caractères max"),
  drinkContribution: z.string().trim().max(200, "200 caractères max"),
});

export type SetContributionsInput = z.infer<typeof setContributionsSchema>;

export const defaultContributionsValues: SetContributionsInput = {
  proposedGameName: "",
  foodContribution: "",
  drinkContribution: "",
};
