// Server Action pour basculer le thème (light <-> dark).

"use server";

import { revalidatePath } from "next/cache";
import { getTheme, setTheme, type Theme } from "@/lib/theme-cookie";

export async function toggleThemeAction(): Promise<{ theme: Theme }> {
  const current = await getTheme();
  const next: Theme = current === "dark" ? "light" : "dark";
  await setTheme(next);
  // Revalide la racine pour que le <html className> reflète le changement.
  revalidatePath("/", "layout");
  return { theme: next };
}
