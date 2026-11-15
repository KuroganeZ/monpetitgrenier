// Cookie qui identifie le navigateur d'un proche sur la liste de cadeaux.
//
// Un seul cookie pour toutes les listes (`mpg_gift`) : renouveler le lien
// ne doit pas empêcher d'annuler une réservation faite avant. Valeur
// aléatoire, aucune donnée perso ; httpOnly, limité à /cadeaux.

import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "mpg_gift";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 an

export async function getGiftCookieId(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value ?? null;
}

/** Le cookie de ce navigateur, créé s'il n'existe pas encore. À appeler
 *  depuis une Server Action (seul endroit où l'on peut poser un cookie). */
export async function ensureGiftCookieId(): Promise<string> {
  const existing = await getGiftCookieId();
  if (existing) return existing;
  const id = randomBytes(16).toString("hex");
  const store = await cookies();
  store.set(COOKIE_NAME, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS,
    path: "/cadeaux",
  });
  return id;
}
