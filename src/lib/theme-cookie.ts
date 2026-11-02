// Gestion du thème (auto / clair / sombre) via cookie côté serveur.
// Lu dans le root layout pour poser la classe du thème sur <html>,
// modifié par une Server Action depuis la page Paramètres.

import "server-only";
import { cookies } from "next/headers";
import { themeSchema, type Theme } from "@/lib/validation/theme";

const COOKIE_NAME = "mpg_theme";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

export async function getTheme(): Promise<Theme> {
  const store = await cookies();
  const parsed = themeSchema.safeParse(store.get(COOKIE_NAME)?.value);
  // Pas de cookie (premier passage, invité) : on suit l'appareil.
  return parsed.success ? parsed.data : "system";
}

export async function setTheme(theme: Theme): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, theme, {
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    path: "/",
  });
}
