// Server Actions de la liste de cadeaux (page publique /cadeaux/[code]) :
// réserver un jeu, annuler sa réservation.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ensureGiftCookieId, getGiftCookieId } from "@/lib/gift-cookie";
import { MAX_GIFTS_PER_BROWSER } from "@/lib/gift-list";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { cancelGiftSchema, reserveGiftSchema } from "@/lib/validation/gift";
import { cancelGift, reserveGift, type GiftResult } from "@/server/gift-list";

type ActionResult = { ok: true } | { ok: false; error: string };

const ERRORS: Record<Exclude<GiftResult, { ok: true }>["reason"], string> = {
  "not-found": "Cette liste ou ce jeu n'existe plus.",
  taken: "Trop tard : quelqu'un vient de le réserver.",
  "too-many": `${MAX_GIFTS_PER_BROWSER} jeux réservés au plus, déjà bien généreux !`,
};

/**
 * Les gardes communes. Le propriétaire connecté ne réserve rien : il ne
 * doit même pas savoir ce qui l'est. Quota par lien (pas d'IP, comme les
 * actions invitées des soirées) : de quoi réserver tranquillement à
 * plusieurs, pas de quoi vider la liste en boucle.
 */
async function guard(shareCode: string): Promise<ActionResult> {
  const session = await auth();
  if (session?.user?.id) {
    return { ok: false, error: "C'est ta liste : laisse tes proches te surprendre." };
  }
  const rl = checkRateLimit(`cadeaux:${shareCode}`, { limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return { ok: false, error: "Tu vas trop vite, patiente un instant." };
  return { ok: true };
}

export async function reserveGiftAction(
  shareCode: string,
  input: unknown,
): Promise<ActionResult> {
  const parsed = reserveGiftSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  const g = await guard(shareCode);
  if (!g.ok) return g;

  try {
    const cookieId = await ensureGiftCookieId();
    const r = await reserveGift({ code: shareCode, cookieId, ...parsed.data });
    if (!r.ok) return { ok: false, error: ERRORS[r.reason] };
    revalidatePath(`/cadeaux/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("reserveGiftAction", { err });
    return { ok: false, error: "La réservation n'a pas marché. Réessaie." };
  }
}

export async function cancelGiftAction(
  shareCode: string,
  input: unknown,
): Promise<ActionResult> {
  const parsed = cancelGiftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Données invalides." };
  const g = await guard(shareCode);
  if (!g.ok) return g;

  const cookieId = await getGiftCookieId();
  if (!cookieId) return { ok: false, error: "Rien à annuler depuis ce navigateur." };
  try {
    const r = await cancelGift({ code: shareCode, cookieId, gameId: parsed.data.gameId });
    if (!r.ok) return { ok: false, error: ERRORS[r.reason] };
    revalidatePath(`/cadeaux/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("cancelGiftAction", { err });
    return { ok: false, error: "L'annulation n'a pas marché. Réessaie." };
  }
}
