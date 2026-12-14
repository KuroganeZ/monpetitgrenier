export const SHELVES = {
  collection: "Collection",
  disponibles: "Disponibles",
  decouverte: "Jamais joués",
  ressortir: "À ressortir",
  prets: "Prêts en cours",
  extensions: "Extensions",
} as const;

export type ShelfKey = keyof typeof SHELVES;

export function isShelf(value: unknown): value is ShelfKey {
  return typeof value === "string" && Object.hasOwn(SHELVES, value);
}

type Box = { id: string; parentGameId: string | null; loans: readonly unknown[] };

export function libraryShelves<T extends Box>(
  boxes: T[], played: ReadonlySet<string>, recent: ReadonlySet<string>,
): Record<ShelfKey, T[]> {
  const available = boxes.filter(g => !g.parentGameId && !g.loans.length);
  return {
    collection: boxes,
    disponibles: available,
    decouverte: available.filter(g => !played.has(g.id)),
    ressortir: available.filter(g => played.has(g.id) && !recent.has(g.id)),
    prets: boxes.filter(g => g.loans.length > 0),
    extensions: boxes.filter(g => g.parentGameId != null),
  };
}
