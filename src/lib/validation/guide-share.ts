// Le choix de l'hôte pour le lien invité d'une première partie : les ids
// des étapes gardées (au moins une). Leur existence dans le guide est
// vérifiée côté serveur, contre le guide enregistré.

import { z } from "zod";

export const guestEtapesSchema = z
  .array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/))
  .min(1, "Garde au moins une étape.")
  .max(50);
