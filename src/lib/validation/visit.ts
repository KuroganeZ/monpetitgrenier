// Une visite envoyée par la page (POST /api/visite) : l'adresse ouverte et
// l'onglet de la fiche jeu. La section en est déduite côté serveur
// (lib/sections.ts) : la page n'impose rien.

import { z } from "zod";

export const visitSchema = z.object({
  pathname: z.string().startsWith("/").max(300),
  onglet: z.string().max(30).nullable(),
  libraryUsage: z.enum(["ce-soir", "oublies"]).nullable().optional(),
});
