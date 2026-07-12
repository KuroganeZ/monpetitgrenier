// Server Action de création du compte propriétaire (premier lancement).

"use server";

import { ownerSetupSchema } from "@/lib/validation/auth";
import { createOwner } from "@/server/owner";
import { logger } from "@/lib/logger";

export type SetupState = { error?: string; done?: boolean };

export async function setupOwnerAction(
  _prev: SetupState | undefined,
  formData: FormData,
): Promise<SetupState> {
  const parsed = ownerSetupSchema.safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  try {
    const res = await createOwner(parsed.data);
    if (!res.ok) return { error: res.reason };
    return { done: true };
  } catch (err) {
    logger.error("setupOwnerAction", { err });
    return { error: "Création impossible. Réessaie." };
  }
}
