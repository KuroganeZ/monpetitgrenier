// Server Actions pour la page Paramètres : CRUD des tags + seed.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { gameTypeFormSchema } from "@/lib/validation/game-type";
import {
  createGameType,
  deleteGameType,
  getGameTypeByNameAndCategory,
  seedDefaultGameTypes,
  updateGameType,
} from "@/server/game-types";
import { logger } from "@/lib/logger";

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
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  // Unicité sur (name, category) — un même nom est OK dans une autre
  // catégorie.
  const existing = await getGameTypeByNameAndCategory(
    parsed.data.name,
    parsed.data.category,
  );
  if (existing) {
    return {
      ok: false,
      error: "Ce tag existe déjà dans cette catégorie.",
    };
  }

  try {
    await createGameType({
      name: parsed.data.name,
      category: parsed.data.category,
      emoji: parsed.data.emoji || null,
    });
    revalidatePath("/settings");
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("createGameTypeAction", { err });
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
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  // Conflit potentiel avec un AUTRE tag (même name+category, id différent).
  const existing = await getGameTypeByNameAndCategory(
    parsed.data.name,
    parsed.data.category,
  );
  if (existing && existing.id !== id) {
    return {
      ok: false,
      error: "Un autre tag a déjà ce nom dans cette catégorie.",
    };
  }

  try {
    await updateGameType(id, {
      name: parsed.data.name,
      category: parsed.data.category,
      emoji: parsed.data.emoji || null,
    });
    revalidatePath("/settings");
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("updateGameTypeAction", { err });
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
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("deleteGameTypeAction", { err });
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}

/**
 * Charge les 56 tags par défaut. DESTRUCTIF : supprime tous les tags
 * existants puis insère les défauts. Les associations Game ↔ Tag sont
 * perdues. À confirmer côté UI avant d'appeler.
 */
export async function seedDefaultGameTypesAction(): Promise<
  ActionResult & { count?: number }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  try {
    const { count } = await seedDefaultGameTypes();
    revalidatePath("/settings");
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true, count };
  } catch (err) {
    logger.error("seedDefaultGameTypesAction", { err });
    return { ok: false, error: "Erreur lors du chargement des défauts." };
  }
}
