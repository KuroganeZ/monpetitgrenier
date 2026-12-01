// Bot de règles : ce qui est accepté à l'envoi d'une question.

import { z } from "zod";
import { BOT_MAX_HISTORY, BOT_MAX_QUESTION } from "@/lib/rules-bot";

export const rulesBotQuestionSchema = z.object({
  gameId: z.string().min(1),
  question: z
    .string()
    .trim()
    .min(2, "Pose ta question.")
    .max(BOT_MAX_QUESTION, `${BOT_MAX_QUESTION} caractères au plus.`),
  // Les échanges de la page, renvoyés à chaque question : rien n'est gardé
  // côté serveur. Bornés, car ils partent tels quels chez le fournisseur.
  history: z
    .array(
      z.object({
        role: z.enum(["user", "bot"]),
        text: z.string().max(6000),
      }),
    )
    .max(BOT_MAX_HISTORY * 2),
  // Joindre aussi la vidéo de règles du jeu : plus lent, et compté dans le
  // quota vidéo du fournisseur. Sans livret, la vidéo est jointe d'office.
  withVideo: z.boolean().optional(),
  // Chercher dans le livret (seconde lecture) : quand le jeu a un guide,
  // elle ne part que sur demande (« Chercher dans le livret »).
  withRulebook: z.boolean().optional(),
});

export type RulesBotQuestion = z.infer<typeof rulesBotQuestionSchema>;

/** Garder une réponse du bot : dans la FAQ de l'aide, ou les règles maison. */
export const keepBotAnswerSchema = z.object({
  gameId: z.string().min(1),
  question: z.string().trim().min(2).max(BOT_MAX_QUESTION),
  answer: z.string().trim().min(1).max(6000),
  where: z.enum(["faq", "rules"]),
});

export type KeepBotAnswer = z.infer<typeof keepBotAnswerSchema>;
