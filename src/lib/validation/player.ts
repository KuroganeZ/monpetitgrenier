// Validation du carnet d'amis : renommer, fusionner.
//
// Même plafond de 40 caractères que scoreLineSchema : un prénom saisi à la
// table et un prénom corrigé ici doivent passer les mêmes portes.

import { z } from "zod";
import { isAvatarColor, isAvatarDie } from "@/lib/player-look";

export const playerNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Un prénom est requis")
    .max(40, "40 caractères maximum"),
});

export const mergePlayersSchema = z
  .object({
    /** L'ami qui disparaît. */
    sourceId: z.string().min(1),
    /** L'ami qui reste et récupère tout. */
    targetId: z.string().min(1, "Choisis avec qui fusionner"),
  })
  .refine((v) => v.sourceId !== v.targetId, {
    message: "Impossible de fusionner quelqu'un avec lui-même.",
    path: ["targetId"],
  });

/** Le jeton d'un ami : un dé de la planche et une couleur de disque. */
export const playerLookSchema = z.object({
  die: z.number().int().refine(isAvatarDie, "Dé inconnu."),
  color: z.string().refine(isAvatarColor, "Couleur inconnue."),
});
