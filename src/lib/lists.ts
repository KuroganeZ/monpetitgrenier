// Onglets de « Mes listes » (/listes?liste=…). Logique pure, testée dans
// lists.test.ts.

export const LIST_KEYS = ["prets", "envies", "achats", "extensions", "partis"] as const;

export type ListKey = (typeof LIST_KEYS)[number];

export const LIST_LABELS: Record<ListKey, string> = {
  prets: "Prêts",
  envies: "Envies",
  achats: "Acquisitions",
  extensions: "Extensions",
  partis: "Partis",
};

/**
 * Onglet actif d'après ?liste=. Tolérant : une valeur inconnue ou absente
 * (vieux lien, faute de frappe) ouvre les prêts plutôt qu'une erreur.
 */
export function parseListParam(value: string | string[] | undefined): ListKey {
  return typeof value === "string" &&
    (LIST_KEYS as readonly string[]).includes(value)
    ? (value as ListKey)
    : "prets";
}

export function listHref(key: ListKey): string {
  return key === "prets" ? "/listes" : `/listes?liste=${key}`;
}

/** URL de la fiche d'un jeu. */
export function gameHref(game: { id: string }): string {
  return `/library/${game.id}`;
}
