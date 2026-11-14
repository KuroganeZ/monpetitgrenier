// Onglets de la fiche jeu — logique pure (clés, parsing, construction d'URL).
//
// L'onglet actif vit dans l'URL (?onglet=), jamais dans un state React :
//   - un lien vers un onglet précis se partage (« regarde les règles de X »),
//     ce qui est le point de départ de la fiche consultable par les invités ;
//   - le bouton Précédent du navigateur fonctionne ;
//   - la fiche reste un Server Component, sans JavaScript.
//
// Même approche que parseLibraryFilters : une valeur invalide retombe
// silencieusement sur le défaut, jamais une 404. Un invité qui reçoit un
// lien vers un onglet qui n'existe pas doit voir la fiche, pas une erreur.

/** Clés d'onglet, dans l'ordre d'affichage. */
export const GAME_TAB_KEYS = ["jeu", "regles", "parties"] as const;

export type GameTabKey = (typeof GAME_TAB_KEYS)[number];

export const DEFAULT_GAME_TAB: GameTabKey = "jeu";

/**
 * Onglets exposés aux INVITÉS. « parties » en est exclu : le journal
 * contient les gagnants, les scores et le coût par partie. L'exclusion
 * est appliquée par parseGameTab, donc forcer ?onglet=parties dans l'URL
 * ne suffit pas à l'atteindre.
 */
export const GUEST_TAB_KEYS = ["jeu", "regles"] as const satisfies readonly GameTabKey[];

/** Libellés affichés. Le ton est celui d'une soirée, pas d'un logiciel. */
export const GAME_TAB_LABELS: Record<GameTabKey, string> = {
  jeu: "Le jeu",
  regles: "Règles",
  // « Nos parties » se coupait en « Nos parti… » sur un téléphone.
  parties: "Parties",
};

function isGameTabKey(value: string): value is GameTabKey {
  return (GAME_TAB_KEYS as readonly string[]).includes(value);
}

/**
 * Onglet actif d'après les searchParams. Tolérant par conception :
 * paramètre absent, inconnu, vide ou répété → onglet par défaut.
 *
 * `allowed` restreint les onglets acceptés (la fiche invité n'expose que
 * « jeu » et « regles » — « parties » contient des données privées). Une
 * clé valide mais non autorisée retombe sur le premier onglet autorisé.
 */
export function parseGameTab(
  value: string | string[] | undefined,
  allowed: readonly GameTabKey[] = GAME_TAB_KEYS,
): GameTabKey {
  const fallback = allowed[0] ?? DEFAULT_GAME_TAB;
  // Un param répété (?onglet=a&onglet=b) arrive en tableau : on prend la
  // première valeur exploitable plutôt que d'ignorer tout le paramètre.
  const candidates = Array.isArray(value) ? value : [value];
  for (const c of candidates) {
    if (typeof c === "string" && isGameTabKey(c) && allowed.includes(c)) {
      return c;
    }
  }
  return fallback;
}

/**
 * URL avec quelques paramètres modifiés, les autres préservés.
 * Une valeur null retire le paramètre.
 *
 * Indispensable : un href relatif de la forme `?onglet=parties` REMPLACE
 * toute la query string. Sans ça, basculer Débutant/Expert dans l'aide
 * (?aidMode=) renverrait sur l'onglet par défaut, et changer d'onglet
 * perdrait le mode d'affichage de l'aide.
 */
export function buildHref(
  pathname: string,
  current: Record<string, string | string[] | undefined>,
  patch: Record<string, string | null>,
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    if (key in patch) continue; // remplacé ci-dessous
    if (typeof value === "string" && value !== "") sp.set(key, value);
    else if (Array.isArray(value) && value[0] != null) sp.set(key, value[0]);
  }
  for (const [key, value] of Object.entries(patch)) {
    if (value != null) sp.set(key, value);
  }
  const qs = sp.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * URL d'un onglet. L'onglet par défaut n'est pas persisté : /library/xyz
 * reste l'URL canonique de la fiche, comme la vue « table » de la
 * bibliothèque.
 */
export function buildTabHref(
  pathname: string,
  current: Record<string, string | string[] | undefined>,
  tab: GameTabKey,
): string {
  return buildHref(pathname, current, {
    onglet: tab === DEFAULT_GAME_TAB ? null : tab,
  });
}
