// Schémas Zod pour les payloads d'authentification.
// Utilisés à la fois côté serveur (authorize Auth.js) et côté formulaire.

import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;
