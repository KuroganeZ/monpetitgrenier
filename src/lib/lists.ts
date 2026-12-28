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

/** Adresse stable des recherches et du filtre de prêts anciens. */
export function listFilterHref(key: ListKey, query = "", overdue = false): string {
  const params = new URLSearchParams();
  if (key !== "prets") params.set("liste", key);
  if (query) params.set("q", query);
  if (key === "prets" && overdue) params.set("retard", "1");
  return params.size ? "/listes?" + params : "/listes";
}

/** Recherche de présentation, indépendante de la clé d'identité du journal. */
export function matchesListText(text: string, query: string): boolean {
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr").replace(/’/g, "'");
  const haystack = normalize(text);
  return normalize(query).trim().split(/\s+/u).filter(Boolean).every(token => haystack.includes(token));
}
