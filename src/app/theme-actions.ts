// Server Action pour choisir le thème (auto, clair ou sombre).

"use server";

import { revalidatePath } from "next/cache";
import { setTheme } from "@/lib/theme-cookie";
import { themeSchema } from "@/lib/validation/theme";

export async function setThemeAction(
  theme: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) return { ok: false, error: "Thème inconnu." };

  await setTheme(parsed.data);
  // Revalide la racine pour que le <html className> reflète le changement.
  revalidatePath("/", "layout");
  return { ok: true };
}
