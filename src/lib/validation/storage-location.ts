// Validation du renommage d'un rangement (Paramètres → Ludothèque).
// Même borne de 120 caractères que le champ du formulaire de jeu.

import { z } from "zod";

export const storageRenameSchema = z.object({
  from: z.string().min(1).max(120),
  to: z.string().trim().min(1, "Donne un nom au rangement.").max(120, "Trop long"),
});
