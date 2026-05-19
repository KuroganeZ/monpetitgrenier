// Gestion du thème (light / dark) via cookie côté serveur.
// Lu dans le root layout pour appliquer la classe "dark" sur <html>,
// modifié par une Server Action depuis la page Paramètres.

import "server-only";
import { cookies } from "next/headers";

const COOKIE_NAME = "mpg_theme";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

export type Theme = "light" | "dark";

export async function getTheme(): Promise<Theme> {
  const store = await cookies();
  const v = store.get(COOKIE_NAME)?.value;
  return v === "dark" ? "dark" : "light";
}

export async function setTheme(theme: Theme): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, theme, {
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    path: "/",
  });
}
