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
//
// playerScores : dict { [participantId]: string }. La valeur est un
// nombre en string (compatible inputs HTML) ou "" pour "pas de score
// pour ce joueur". Côté DB on filtre les "" et on créé une ligne par
// score non-vide.

export const nightGameScoreSchema = z.object({
  winnerParticipantId: z.string(), // "" = coop / null après normalize
  rating: z
    .string()
    .refine(
      (s) => s === "" || ["1", "2", "3", "4", "5"].includes(s),
      "Note invalide (1-5)",
    ),
  playNote: z.string().trim().max(500, "500 caractères max"),
  playerScores: z
    .record(
      z.string(), // participantId
      z.string().refine(
        // Accepte "", "0", "123", "-5" (perso négatifs autorisés pour
        // les jeux où on peut être dans le rouge). On exclut juste les
        // formats non-entiers et les overflows raisonnables.
        (s) => s === "" || /^-?\d{1,9}$/.test(s),
        "Score invalide (entier requis)",
      ),
    )
    .default({}),
});

export type NightGameScoreInput = z.infer<typeof nightGameScoreSchema>;

export const defaultNightGameScoreValues: NightGameScoreInput = {
  winnerParticipantId: "",
  rating: "",
  playNote: "",
  playerScores: {},
};

/**
 * Convertit les valeurs string du formulaire en valeurs DB. Le dict de
 * playerScores est converti en tableau, en filtrant les entrées vides.
 */
export function normalizeNightGameScoreForDb(input: NightGameScoreInput) {
  const playerScores: Array<{ participantId: string; score: number }> = [];
  for (const [participantId, scoreStr] of Object.entries(
    input.playerScores ?? {},
  )) {
    if (scoreStr !== "") {
      playerScores.push({
        participantId,
        score: Number(scoreStr),
      });
    }
  }
  return {
    winnerParticipantId: input.winnerParticipantId || null,
    rating: input.rating ? Number(input.rating) : null,
    playNote: input.playNote || null,
    playerScores,
  };
}
