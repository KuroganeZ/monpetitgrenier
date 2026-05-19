// Server Actions au niveau d'une soirée (propose / retire un jeu).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  addGameToNight,
  deleteNight,
  removeGameFromNight,
  setNightGamePlayed,
  setNightRecap,
} from "@/server/nights";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Vérifie que la session est propriétaire de la soirée. */
async function requireOwnership(
  nightId: string,
): Promise<
  | { ok: false; error: string }
  | { ok: true; nightId: string }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié." };
  }
  const night = await db.night.findUnique({
    where: { id: nightId },
    select: { ownerId: true },
  });
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }
  if (night.ownerId !== session.user.id) {
    return { ok: false, error: "Tu n'es pas propriétaire de cette soirée." };
  }
  return { ok: true, nightId };
}

export async function proposeGameAction(
  nightId: string,
  gameId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await addGameToNight(nightId, gameId);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    console.error("[proposeGameAction]", err);
    return { ok: false, error: "Erreur lors de la proposition." };
  }
}

export async function unproposeGameAction(
  nightId: string,
  nightGameId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await removeGameFromNight(nightGameId);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    console.error("[unproposeGameAction]", err);
    return { ok: false, error: "Erreur lors du retrait." };
  }
}

export async function setNightGamePlayedAction(
  nightId: string,
  nightGameId: string,
  played: boolean,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await setNightGamePlayed(nightGameId, played);
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    console.error("[setNightGamePlayedAction]", err);
    return { ok: false, error: "Erreur lors de la mise à jour." };
  }
}

export async function setNightRecapAction(
  nightId: string,
  recap: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const trimmed = typeof recap === "string" ? recap.trim() : "";
  if (trimmed.length > 5000) {
    return { ok: false, error: "Notes trop longues (5000 caractères max)." };
  }

  try {
    await setNightRecap(nightId, trimmed === "" ? null : trimmed);
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    console.error("[setNightRecapAction]", err);
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function deleteNightAction(
  nightId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  try {
    await deleteNight(nightId);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    console.error("[deleteNightAction]", err);
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}
