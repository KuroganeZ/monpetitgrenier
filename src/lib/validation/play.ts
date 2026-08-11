// Validation du log d'une partie hors soirée (« J'y ai joué »).
//
// Même convention de date que night.ts : le client envoie une chaîne ISO
// (input date → minuit TZ navigateur, converti en Z), le serveur fait le
// new Date(). playersCount arrive en string (input HTML) et devient un
// nombre ou null.
//
// Le contexte SOIREE n'est pas proposé ici : les parties de soirée sont
// créées par le couplage serveur (NightGame → Play), pas par ce formulaire.

import { z } from "zod";

export const PLAY_CONTEXTS = ["SOLO", "MAISON", "EXTERIEUR"] as const;

export const playFormSchema = z.object({
  playedAt: z
    .string()
    .min(1, "La date est requise")
    .refine(
      (s) => !Number.isNaN(new Date(s).getTime()),
      "Date invalide",
    ),
  playersCount: z
    .string()
    .refine(
      (s) => s === "" || /^\d{1,2}$/.test(s),
      "Nombre de joueurs invalide",
    )
    .default(""),
  context: z.enum(PLAY_CONTEXTS).default("MAISON"),
});

export type PlayFormValues = z.infer<typeof playFormSchema>;

export const defaultPlayFormValues: PlayFormValues = {
  playedAt: "",
  playersCount: "",
  context: "MAISON",
};

/** Convertit les valeurs string du formulaire en valeurs DB. */
export function normalizePlayForDb(input: PlayFormValues) {
  return {
    playedAt: new Date(input.playedAt),
    playersCount: input.playersCount ? Number(input.playersCount) : null,
    context: input.context,
  };
}
