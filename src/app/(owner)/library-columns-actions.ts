// Server Action du panneau « Colonnes » du tableau de la ludothèque :
// enregistre le choix dans un cookie, puis redessine l'accueil (et les
// Paramètres, qui proposent les mêmes cases).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { setLibraryColumns } from "@/lib/library-columns-cookie";
import { libraryColumnsSchema } from "@/lib/validation/library-columns";

export async function setLibraryColumnsAction(
  columns: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = libraryColumnsSchema.safeParse(columns);
  if (!parsed.success) return { ok: false, error: "Colonnes inconnues." };

  await setLibraryColumns(parsed.data);
  revalidatePath("/");
  revalidatePath("/settings");
  return { ok: true };
}
