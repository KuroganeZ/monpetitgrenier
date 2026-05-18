// Validation pour le formulaire de création / édition d'une soirée.
//
// Convention de date :
//   - Le client envoie la date au format ISO 8601 (avec "Z") après conversion
//     depuis l'input datetime-local en TZ navigateur.
//   - Le schéma valide juste que c'est une chaîne parsable en Date.
//   - normalizeForDb fait le `new Date()` côté serveur (toujours UTC grâce au Z).

import { z } from "zod";

export const nightFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Le titre est requis")
    .max(120, "120 caractères max"),
  date: z
    .string()
    .min(1, "La date est requise")
    .refine(
      (s) => !Number.isNaN(new Date(s).getTime()),
      "Date invalide",
    ),
  location: z.string().trim().max(200, "200 caractères max"),
  description: z.string().trim().max(2000, "2000 caractères max"),
});

export type NightFormValues = z.infer<typeof nightFormSchema>;

export const defaultNightFormValues: NightFormValues = {
  title: "",
  date: "",
  location: "",
  description: "",
};

/** Convertit les "" en null et la date string ISO en Date avant insertion en DB. */
export function normalizeNightForDb(input: NightFormValues) {
  return {
    title: input.title,
    date: new Date(input.date),
    location: input.location || null,
    description: input.description || null,
  };
}
