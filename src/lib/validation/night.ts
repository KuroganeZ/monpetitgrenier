// Validation pour le formulaire de création / édition d'une soirée.
//
// Convention de date :
//   - Le client envoie les dates au format ISO 8601 (avec "Z") après conversion
//     depuis l'input datetime-local en TZ navigateur.
//   - Le schéma valide juste que ce sont des chaînes parsables en Date.
//   - normalizeForDb fait le `new Date()` côté serveur (toujours UTC grâce au Z).
//
// Une date : soirée classique. Plusieurs : sondage, les invités diront
// lesquelles leur conviennent (cf. server/date-poll.ts).

import { z } from "zod";

/** Au-delà, répondre à chaque date devient une corvée. */
export const MAX_DATE_OPTIONS = 6;

export const nightFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Le titre est requis")
    .max(120, "120 caractères max"),
  // Des objets, pas des chaînes : useFieldArray de React Hook Form l'exige.
  dates: z
    .array(
      z.object({
        value: z
          .string()
          .min(1, "La date est requise")
          .refine(
            (s) => !Number.isNaN(new Date(s).getTime()),
            "Date invalide",
          ),
      }),
    )
    .min(1, "La date est requise")
    .max(MAX_DATE_OPTIONS, `${MAX_DATE_OPTIONS} dates maximum`),
  location: z.string().trim().max(200, "200 caractères max"),
  description: z.string().trim().max(2000, "2000 caractères max"),
});

export type NightFormValues = z.infer<typeof nightFormSchema>;

export const defaultNightFormValues: NightFormValues = {
  title: "",
  dates: [{ value: "" }],
  location: "",
  description: "",
};

/**
 * Convertit les "" en null et les dates ISO en Date avant insertion en DB.
 * Une même date saisie deux fois n'en fait qu'une ; s'il n'en reste qu'une,
 * c'est une soirée classique, sans sondage.
 */
export function normalizeNightForDb(input: NightFormValues) {
  const times = [
    ...new Set(input.dates.map((d) => new Date(d.value).getTime())),
  ].sort((a, b) => a - b);
  const datePending = times.length > 1;
  return {
    title: input.title,
    date: new Date(times[times.length - 1]),
    datePending,
    dateOptions: datePending ? times.map((t) => new Date(t)) : [],
    location: input.location || null,
    description: input.description || null,
  };
}

/** « Fixer cette date » : l'identifiant de la date retenue. */
export const fixNightDateSchema = z.object({ optionId: z.string().min(1) });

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

export const nightChoiceSchema = z.object({
  nightId: z.string().min(1).max(128),
  expected: z.string().min(1).max(128).nullable(),
  proposalId: z.string().min(1).max(128).nullable(),
}).strict();
