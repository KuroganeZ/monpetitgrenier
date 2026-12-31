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

// ─── Partie terminée avec scores (porte « c'est déjà fini ») ───────────────
//
// Deux différences avec le formulaire ci-dessus : les joueurs sont nommés
// (et non plus comptés), et chaque ligne porte un score optionnel. Le
// gagnant n'est PAS dans le schéma — il se déduit du sens de victoire du
// jeu, côté serveur. Le demander serait redemander ce qu'on sait déjà.

/** Une ligne de score, telle qu'elle arrive du formulaire. */
export const scoreLineSchema = z.object({
  /** Prénom saisi. Le serveur le rattache au carnet (ou l'y ajoute). */
  name: z.string().trim().min(1, "Un prénom est requis").max(40),
  /** Chaîne libre : "" = a joué sans score. Accepte le signe moins. */
  score: z
    .string()
    .refine(
      (s) => s === "" || /^-?\d{1,6}$/.test(s),
      "Score invalide",
    )
    .default(""),
});

export const finishedPlaySchema = z.object({
  liveDraftId: z.uuid().optional(), // stable identity minted when starting live play
  griottePartyId: z.uuid().optional(), // compatibility with H15 linked clients
  durationSeconds: z.number().int().min(0).max(2147483647).optional(),
  roundCount: z.number().int().positive().max(2147483647).optional(),
  outsideTitle: z.string().trim().min(1, "Indique le nom du jeu.").max(150).optional(),
  memory: z.string().trim().max(400).optional(),
  playedAt: z
    .string()
    .min(1, "La date est requise")
    .refine((s) => !Number.isNaN(new Date(s).getTime()), "Date invalide"),
  context: z.enum(PLAY_CONTEXTS).default("MAISON"),
  lines: z
    .array(scoreLineSchema)
    .min(1, "Il faut au moins un joueur")
    .max(12, "Douze joueurs maximum"),
  /** Uniquement lu pour un jeu coopératif : la table a-t-elle gagné ? */
  coopWon: z.boolean().default(false),
  /**
   * Sens de victoire. Envoyé avec la partie mais ENREGISTRÉ SUR LE JEU :
   * c'est une règle du jeu, pas une décision du soir. On le fait passer
   * ici pour que le réglage et la première saisie tiennent en un aller.
   */
  scoreDirection: z.enum(["HIGHEST", "LOWEST", "COOP"]).default("HIGHEST"),
});

/** MCP records a historical result, not a local live draft. Never accept
 * identities whose journal transaction is only owned by the live form. */
export const historicalMcpPlaySchema = finishedPlaySchema.omit({
  outsideTitle: true, scoreDirection: true, liveDraftId: true, griottePartyId: true,
}).strict();

export type ScoreLineValues = z.infer<typeof scoreLineSchema>;
export type FinishedPlayValues = z.infer<typeof finishedPlaySchema>;

/** Convertit une ligne de formulaire en score exploitable. */
export function normalizeScoreLine(line: ScoreLineValues): {
  name: string;
  score: number | null;
} {
  return {
    name: line.name.trim(),
    score: line.score === "" ? null : Number(line.score),
  };
}

/**
 * « J'y ai déjà joué » sans date (Game.playedBefore), depuis la fiche :
 * juste l'interrupteur, aucune partie créée.
 */
export const playedBeforeSchema = z.object({
  gameId: z.string().min(1),
  playedBefore: z.boolean(),
});
