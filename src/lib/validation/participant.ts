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

export const setDateAnswerSchema = z.object({
  optionId: z.string().min(1),
  answer: z.enum(["YES", "NO", "MAYBE"]),
});

export const setAlternativeDateSchema = z.object({
  isoDate: z.union([z.string().min(1), z.null()]),
});

export type SetAlternativeDateInput = z.infer<typeof setAlternativeDateSchema>;

// Contributions optionnelles d'un invité : nourriture et boisson. Champs
// texte libre, "" = pas rempli (converti en null à l'insertion côté
// server).
//
// Note historique : il y avait aussi un champ proposedGameName texte
// libre. Il a été remplacé par GuestProposeGameDialog qui crée un vrai
// NightGame depuis la bibliothèque du owner. Le champ DB est conservé
// pour ne pas perdre les données existantes, mais l'UI n'expose plus
// la saisie ni l'affichage.
export const setContributionsSchema = z.object({
  foodContribution: z.string().trim().max(200, "200 caractères max"),
  drinkContribution: z.string().trim().max(200, "200 caractères max"),
});

export type SetContributionsInput = z.infer<typeof setContributionsSchema>;

export const defaultContributionsValues: SetContributionsInput = {
  foodContribution: "",
  drinkContribution: "",
};
