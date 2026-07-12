// Schémas Zod pour les payloads d'authentification.
// Utilisés à la fois côté serveur (authorize Auth.js) et côté formulaire.

import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;

// Création du compte propriétaire au premier lancement (/setup).
export const ownerSetupSchema = z.object({
  email: z.string().email("Email invalide"),
  name: z.string().trim().min(1, "Prénom requis").max(80, "Trop long"),
  password: z.string().min(8, "8 caractères minimum"),
});

export type OwnerSetupInput = z.infer<typeof ownerSetupSchema>;
