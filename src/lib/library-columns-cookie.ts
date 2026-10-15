// Colonnes choisies pour le tableau de la ludothèque, gardées dans un
// cookie. Lu par l'accueil (Server Component) pour afficher directement
// le bon tableau, sans clignotement ; écrit par une Server Action depuis
// le panneau « Colonnes ». Même principe que theme-cookie.ts.

import "server-only";
import { cookies } from "next/headers";
import {
  parseLibraryColumns,
  serializeLibraryColumns,
  type LibraryColumn,
} from "@/lib/library-columns";

const COOKIE_NAME = "mpg_library_columns";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

export async function getLibraryColumns(): Promise<LibraryColumn[]> {
  const store = await cookies();
  return parseLibraryColumns(store.get(COOKIE_NAME)?.value);
}

export async function setLibraryColumns(columns: LibraryColumn[]): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, serializeLibraryColumns(columns), {
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
    path: "/",
  });
}
