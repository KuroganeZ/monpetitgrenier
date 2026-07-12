// Accès serveur au compte propriétaire (création au premier lancement).
// Seul module autorisé à toucher Prisma pour User côté setup.

import "server-only";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";

/** True si un compte propriétaire existe déjà (app mono-utilisateur). */
export async function hasOwner(): Promise<boolean> {
  const count = await db.user.count();
  return count > 0;
}

/**
 * Crée LE compte propriétaire. Refuse si un compte existe déjà (l'app est
 * mono-utilisateur : /setup n'est utilisable qu'une fois). Le mot de passe
 * est hashé bcrypt (même coût que scripts/create-owner.js).
 */
export async function createOwner(input: {
  email: string;
  name: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (await hasOwner()) {
    return { ok: false, reason: "Un compte propriétaire existe déjà." };
  }
  const passwordHash = await hash(input.password, 10);
  await db.user.create({
    data: { email: input.email, name: input.name, passwordHash },
  });
  return { ok: true };
}
