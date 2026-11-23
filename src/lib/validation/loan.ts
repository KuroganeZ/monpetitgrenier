// Validation d'un prêt (« Prêter… » sur la fiche d'un jeu).
//
// Même convention de date que play.ts : le client envoie une chaîne ISO
// (input date converti par new Date().toISOString()), le serveur fait le
// new Date(). Même plafond de prénom que le carnet (player.ts) : le prénom
// prêté devient, ou retrouve, un ami du carnet.

import { z } from "zod";

/** Tolérance pour « pas dans le futur » : un « aujourd'hui » saisi à
 *  minuit d'un autre fuseau ne doit pas être refusé. */
const ONE_DAY_MS = 86_400_000;

export const lendGameSchema = z.object({
  gameId: z.string().min(1),
  borrowerName: z
    .string()
    .trim()
    .min(1, "À qui ? Un prénom est requis")
    .max(40, "40 caractères maximum"),
  lentAt: z
    .string()
    .min(1, "La date est requise")
    .refine((s) => !Number.isNaN(new Date(s).getTime()), "Date invalide")
    .refine(
      (s) => new Date(s).getTime() <= Date.now() + ONE_DAY_MS,
      "Le prêt ne peut pas commencer dans le futur",
    ),
});

export type LendGameInput = z.infer<typeof lendGameSchema>;

/** « Rendu », avec ce qu'on a remarqué au retour, facultatif. */
export const returnLoanSchema = z.object({
  loanId: z.string().min(1),
  note: z.string().trim().max(200, "200 caractères maximum"),
});

export const loanIdSchema = z.string().min(1);
