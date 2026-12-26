import { z } from "zod";
import { RATING_MIN, RATING_MAX, RATING_STEP } from "@/lib/rating";

/** Même contrat pour formulaire, actions, sélection multiple et MCP. */
export const personalRatingSchema = z.number()
  .min(RATING_MIN, "Entre 1 et 10")
  .max(RATING_MAX, "Entre 1 et 10")
  .multipleOf(RATING_STEP, "Par pas de 0,5")
  .nullable();
