// Server Actions côté invité (page publique /n/[shareCode]).

"use server";

import { revalidatePath } from "next/cache";
import {
  joinNightSchema,
  setAlternativeDateSchema,
  setRsvpSchema,
} from "@/lib/validation/participant";
import { setParticipantCookieValue } from "@/lib/participant-cookie";
import { getNightByShareCode } from "@/server/nights";
import {
  createParticipant,
  getCurrentParticipant,
  setParticipantAlternativeDate,
  setParticipantRsvp,
} from "@/server/participants";

type ActionResult =
  | { ok: true }
  | { ok: false; error: string };

type GuestContext =
  | { ok: false; error: string }
  | {
      ok: true;
      participantId: string;
    };

async function requireGuestContext(shareCode: string): Promise<GuestContext> {
  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }
  if (night.date.getTime() < Date.now()) {
    return { ok: false, error: "Cette soirée est déjà passée." };
  }
  const me = await getCurrentParticipant(shareCode);
  if (!me) {
    return { ok: false, error: "Tu n'es pas inscrit·e à cette soirée." };
  }
  return { ok: true, participantId: me.id };
}

export async function joinNightAction(
  shareCode: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = joinNightSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prénom invalide",
    };
  }

  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }

  if (night.date.getTime() < Date.now()) {
    return { ok: false, error: "Cette soirée est déjà passée." };
  }

  try {
    const { cookieId } = await createParticipant(night.id, parsed.data.name);
    await setParticipantCookieValue(shareCode, cookieId);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    console.error("[joinNightAction]", err);
    return { ok: false, error: "Erreur lors de la connexion. Réessaie." };
  }
}

export async function setRsvpAction(
  shareCode: string,
  rsvp: "YES" | "NO" | "MAYBE",
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setRsvpSchema.safeParse({ rsvp });
  if (!parsed.success) return { ok: false, error: "Valeur invalide." };

  try {
    await setParticipantRsvp(ctx.participantId, parsed.data.rsvp);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    console.error("[setRsvpAction]", err);
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function setAlternativeDateAction(
  shareCode: string,
  isoDate: string | null,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setAlternativeDateSchema.safeParse({ isoDate });
  if (!parsed.success) return { ok: false, error: "Date invalide." };

  let date: Date | null = null;
  if (parsed.data.isoDate) {
    date = new Date(parsed.data.isoDate);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: "Date invalide." };
    }
  }

  try {
    await setParticipantAlternativeDate(ctx.participantId, date);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    console.error("[setAlternativeDateAction]", err);
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}
