// Validation des opérations en lot de la ludothèque (sélection multiple).

import { z } from "zod";
import { personalRatingSchema } from "./rating";

/** Plus que toute une collection : une borne contre un envoi aberrant. */
export const BULK_MAX = 500;

/** Les jeux sélectionnés, sans doublon. */
export const gameIdsSchema = z
  .array(z.string().min(1).max(64))
  .min(1, "Aucun jeu sélectionné.")
  .max(BULK_MAX, "Trop de jeux sélectionnés.")
  .transform((ids) => [...new Set(ids)]);

/** Un tag choisi dans la liste (id de GameType). */
export const typeIdSchema = z.string().min(1, "Choisis un tag.").max(64);

/** Rangement : vide = on retire le rangement. Même borne que le formulaire. */
export const storageLocationSchema = z
  .string()
  .trim()
  .max(120, "Trop long")
  .transform((s) => (s === "" ? null : s));

/** Note perso en lot, sur 10 (1 à 10 par pas de 0,5), ou null pour l'effacer. */
export const bulkRatingSchema = personalRatingSchema;
