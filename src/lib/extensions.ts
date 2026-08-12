// Analyse des dépendances entre un jeu de base et ses extensions.
//
// Fonctions pures, sans DB : l'appelant fournit ce qu'il a déjà chargé.
//
// Le problème qu'on résout : une extension ne se joue pas seule. Posséder
// « Les Ailes d'Océanie » sans posséder « Wingspan » est une impasse, et
// rien dans l'app ne le signalait — l'extension apparaissait comme un jeu
// normal de la collection.
//
// Ce qu'on NE fait PAS : mesurer une complétude « 2 extensions sur 5 ».
// On ne connaît que les extensions saisies, pas le catalogue réel de
// l'éditeur. Annoncer « 2/5 » supposerait un référentiel qu'on n'a pas
// (BGG ne l'expose pas de façon fiable) — ce serait un chiffre inventé.

/** Ce dont l'analyse a besoin : un jeu réduit à ses liens de parenté. */
export type ExtensionNode = {
  id: string;
  name: string;
  wishlist: boolean;
  /** Non-null si ce jeu est une extension. */
  parentGameId: string | null;
};

/**
 * État d'une extension vis-à-vis de son jeu de base.
 *   - jouable  : extension possédée, base possédée
 *   - orpheline: extension possédée, base absente ou seulement en wishlist
 *   - souhaitee: extension en wishlist (la base importe peu ici)
 */
export type ExtensionStatus = "jouable" | "orpheline" | "souhaitee";

export type ExtensionIssue = {
  extensionId: string;
  extensionName: string;
  status: ExtensionStatus;
  /** Nom du jeu de base, null s'il n'est plus dans la collection. */
  parentName: string | null;
  /** Le jeu de base est-il seulement souhaité (pas possédé) ? */
  parentIsWishlist: boolean;
};

/**
 * Statut d'une extension donnée. `parent` est null quand le jeu de base
 * n'existe pas / plus (extension orpheline après suppression du parent —
 * cf. onDelete: SetNull sur Game.parentGameId).
 */
export function statusOf(
  extension: ExtensionNode,
  parent: ExtensionNode | null,
): ExtensionStatus {
  if (extension.wishlist) return "souhaitee";
  // Extension possédée : elle n'est jouable que si la base l'est aussi.
  if (parent == null || parent.wishlist) return "orpheline";
  return "jouable";
}

/**
 * Extensions possédées qui ne peuvent pas être jouées, faute de posséder
 * le jeu de base. C'est le seul cas qui mérite une alerte : l'utilisateur
 * a dépensé de l'argent pour quelque chose d'inutilisable en l'état.
 *
 * Les extensions en wishlist sont ignorées (souhaiter une extension sans
 * avoir la base est un projet d'achat, pas une anomalie).
 */
export function findOrphanExtensions(
  games: ExtensionNode[],
): ExtensionIssue[] {
  const byId = new Map(games.map((g) => [g.id, g]));

  return games
    .filter((g) => g.parentGameId != null && !g.wishlist)
    .map((ext) => {
      const parent = byId.get(ext.parentGameId!) ?? null;
      return {
        extensionId: ext.id,
        extensionName: ext.name,
        status: statusOf(ext, parent),
        parentName: parent?.name ?? null,
        parentIsWishlist: parent?.wishlist ?? false,
      };
    })
    .filter((issue) => issue.status === "orpheline");
}

export type ExtensionBreakdown = {
  total: number;
  owned: number;
  wishlist: number;
};

/**
 * Répartition possédées / souhaitées parmi les extensions d'un jeu.
 * Sert à afficher « 3 extensions · 2 possédées » sans jamais prétendre
 * connaître le catalogue complet de l'éditeur.
 */
export function breakdownExtensions(
  extensions: Array<{ wishlist: boolean }>,
): ExtensionBreakdown {
  const owned = extensions.filter((e) => !e.wishlist).length;
  return {
    total: extensions.length,
    owned,
    wishlist: extensions.length - owned,
  };
}
