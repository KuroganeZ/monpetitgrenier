// Server Actions pour la page Paramètres : CRUD des types de jeux.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { gameTypeFormSchema } from "@/lib/validation/game-type";
import {
  createGameType,
  deleteGameType,
  getGameTypeByName,
  updateGameType,
} from "@/server/game-types";

type ActionResult = { ok: true } | { ok: false; error: string };

async function requireAuth(): Promise<
  | { ok: false; error: string }
  | { ok: true; userId: string }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié." };
  }
  return { ok: true, userId: session.user.id };
}

export async function createGameTypeAction(
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  const parsed = gameTypeFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nom invalide.",
    };
  }

  const existing = await getGameTypeByName(parsed.data.name);
  if (existing) {
    return { ok: false, error: "Ce type existe déjà." };
  }

  try {
    await createGameType(parsed.data.name);
    revalidatePath("/settings");
    revalidatePath("/library");
    return { ok: true };
  } catch (err) {
    console.error("[createGameTypeAction]", err);
    return { ok: false, error: "Erreur lors de la création." };
  }
}

export async function updateGameTypeAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  const parsed = gameTypeFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nom invalide.",
    };
  }

  // Vérifier qu'aucun autre type n'a déjà ce nom
  const existing = await getGameTypeByName(parsed.data.name);
  if (existing && existing.id !== id) {
    return { ok: false, error: "Un autre type a déjà ce nom." };
  }

  try {
    await updateGameType(id, parsed.data.name);
    revalidatePath("/settings");
    revalidatePath("/library");
    return { ok: true };
  } catch (err) {
    console.error("[updateGameTypeAction]", err);
    return { ok: false, error: "Erreur lors de la modification." };
  }
}

export async function deleteGameTypeAction(
  id: string,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  try {
    await deleteGameType(id);
    revalidatePath("/settings");
    revalidatePath("/library");
    return { ok: true };
  } catch (err) {
    console.error("[deleteGameTypeAction]", err);
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}
