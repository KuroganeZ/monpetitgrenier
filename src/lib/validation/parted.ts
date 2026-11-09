// « Je m'en suis séparé » : l'identifiant du jeu, seule donnée reçue.

import { z } from "zod";

export const partedGameIdSchema = z.string().min(1);
