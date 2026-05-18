// Cookie qui identifie un invité dans une soirée.
//
// Convention :
//   - un cookie distinct par soirée : `mpg_pid_<shareCode>`
//   - valeur = `cookieId` du Participant (random, unique au sein de la soirée)
//   - httpOnly + sameSite=lax + maxAge ~ 1 an
//
// On stocke le `cookieId` du Participant (pas son `id` interne), pour rester
// cohérent avec le modèle Prisma qui a `@@unique([nightId, cookieId])`.

import "server-only";
import { cookies } from "next/headers";

const COOKIE_PREFIX = "mpg_pid_";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 an

function cookieName(shareCode: string): string {
  return `${COOKIE_PREFIX}${shareCode}`;
}

export async function getParticipantCookieValue(
  shareCode: string,
): Promise<string | null> {
  const store = await cookies();
  return store.get(cookieName(shareCode))?.value ?? null;
}

export async function setParticipantCookieValue(
  shareCode: string,
  cookieId: string,
): Promise<void> {
  const store = await cookies();
  store.set(cookieName(shareCode), cookieId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}
