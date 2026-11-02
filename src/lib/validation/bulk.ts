// Validation des opérations en lot de la ludothèque (sélection multiple).

import { z } from "zod";

/** Plus que toute une collection : une borne contre un envoi aberrant. */
export const BULK_MAX = 500;

/** Les jeux sélectionnés, sans doublon. */
export const gameIdsSchema = z
  .array(z.string().min(1).max(64))
  .min(1, "Aucun jeu sélectionné.")
  .max(BULK_MAX, "Trop de jeux sélectionnés.")
  .transform((ids) => [...new Set(ids)]);
