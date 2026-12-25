import type { FocusState } from "./game-focus";

export const SHELVES = {
  collection: "Collection",
  bientot: "À explorer bientôt",
  "bientot-jouer": "À explorer bientôt · Jouer",
  "bientot-apprendre": "À explorer bientôt · Apprendre",
  disponibles: "Disponibles",
  decouverte: "Jamais joués",
  ressortir: "À ressortir",
  prets: "Prêts en cours",
  extensions: "Extensions",
} as const;

export type ShelfKey = keyof typeof SHELVES;

export function isFocusShelf(value: ShelfKey | undefined): boolean {
  return value === "bientot" || value === "bientot-jouer" || value === "bientot-apprendre";
}

export function isShelf(value: unknown): value is ShelfKey {
  return typeof value === "string" && Object.hasOwn(SHELVES, value);
}

type Box = { id: string; parentGameId: string | null; loans: readonly unknown[] };

export function libraryShelves<T extends Box>(
  boxes: T[], played: ReadonlySet<string>, recent: ReadonlySet<string>,
  focus: ReadonlyMap<string, FocusState> = new Map(),
): Record<ShelfKey, T[]> {
  const available = boxes.filter(g => !g.parentGameId && !g.loans.length);
  return {
    collection: boxes,
    bientot: boxes.filter(g => focus.get(g.id)?.play || focus.get(g.id)?.learn),
    "bientot-jouer": boxes.filter(g => focus.get(g.id)?.play),
    "bientot-apprendre": boxes.filter(g => focus.get(g.id)?.learn),
    disponibles: available,
    decouverte: available.filter(g => !played.has(g.id)),
    ressortir: available.filter(g => played.has(g.id) && !recent.has(g.id)),
    prets: boxes.filter(g => g.loans.length > 0),
    extensions: boxes.filter(g => g.parentGameId != null),
  };
}
