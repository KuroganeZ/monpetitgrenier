// Onglets de « Mes listes » (/listes?liste=…). Logique pure, testée dans
// lists.test.ts.

export const LIST_KEYS = ["envies", "prets", "extensions", "partis"] as const;

export type ListKey = (typeof LIST_KEYS)[number];

export const LIST_LABELS: Record<ListKey, string> = {
  envies: "Envies",
  prets: "Prêts",
  extensions: "Extensions",
  partis: "Partis",
};

/**
 * Onglet actif d'après ?liste=. Tolérant : une valeur inconnue ou absente
 * (vieux lien, faute de frappe) ouvre les envies plutôt qu'une erreur.
 */
export function parseListParam(value: string | string[] | undefined): ListKey {
  return typeof value === "string" &&
    (LIST_KEYS as readonly string[]).includes(value)
    ? (value as ListKey)
    : "envies";
}

export function listHref(key: ListKey): string {
  return key === "envies" ? "/listes" : `/listes?liste=${key}`;
}

/** URL de la fiche d'un jeu : chaque statut a son adresse canonique. */
export function gameHref(game: { id: string; wishlist: boolean }): string {
  return game.wishlist ? `/wishlist/${game.id}` : `/library/${game.id}`;
}
