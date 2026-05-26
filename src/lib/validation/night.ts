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

// ─── Score de partie (sur NightGame, après wasPlayed=true) ───
//
// Tous les champs sont optionnels : l'owner peut saisir progressivement
// juste ce qui l'intéresse (le gagnant seul, juste une note, etc.).
//
// winnerParticipantId : "" (vide) signifie "coop / pas de gagnant".
// Côté DB on stocke null dans les deux cas (pas de distinction). Si le
// owner veut indiquer explicitement le caractère coop, il peut le mettre
// dans playNote.

export const nightGameScoreSchema = z.object({
  winnerParticipantId: z.string(), // "" = coop / null après normalize
  winnerScore: z
    .string()
    .refine(
      (s) => s === "" || /^\d+$/.test(s),
      "Le score doit être un nombre entier positif (ou vide)",
    ),
  rating: z
    .string()
    .refine(
      (s) => s === "" || ["1", "2", "3", "4", "5"].includes(s),
      "Note invalide (1-5)",
    ),
  playNote: z.string().trim().max(500, "500 caractères max"),
});

export type NightGameScoreInput = z.infer<typeof nightGameScoreSchema>;

export const defaultNightGameScoreValues: NightGameScoreInput = {
  winnerParticipantId: "",
  winnerScore: "",
  rating: "",
  playNote: "",
};

/**
 * Convertit les valeurs string du formulaire en valeurs DB (null ou nombre).
 * À utiliser dans la Server Action avant l'appel à setNightGameScore.
 */
export function normalizeNightGameScoreForDb(input: NightGameScoreInput) {
  return {
    winnerParticipantId: input.winnerParticipantId || null,
    winnerScore: input.winnerScore ? Number(input.winnerScore) : null,
    rating: input.rating ? Number(input.rating) : null,
    playNote: input.playNote || null,
  };
}
