// Sections repliées de la ludothèque, retenues par le navigateur.
//
// Un confort par appareil, pas une donnée : on les garde dans le
// localStorage, une liste par tri (replier « Bof » en tri « Mes préférés »
// ne replie pas la lettre B en tri A→Z). Les clés sont celles de
// groupLibraryGames (« note-3 », « nom-66 »…).

import type { LibrarySort } from "@/lib/library-filters";
import { foldedSectionsSchema } from "@/lib/validation/folded-sections";

export function foldedSectionsKey(sort: LibrarySort): string {
  return `mpg:sections-repliees:${sort}`;
}

/** Relit la liste stockée ; tout ce qui ne va pas donne « rien de replié ». */
export function parseFoldedSections(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = foldedSectionsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/** Replie ou déplie une section, sans toucher aux autres. */
export function toggleFolded(folded: string[], key: string): string[] {
  return folded.includes(key)
    ? folded.filter((k) => k !== key)
    : [...folded, key];
}
