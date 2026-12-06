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
  /** Non-null si ce jeu est une extension. */
  parentGameId: string | null;
};

/**
 * État d'une extension vis-à-vis de son jeu de base.
 *   - jouable  : la base est dans la collection
 *   - orpheline: la base est absente
 */
export type ExtensionStatus = "jouable" | "orpheline";

export type ExtensionIssue = {
  extensionId: string;
  extensionName: string;
  status: ExtensionStatus;
  /** Nom du jeu de base, null s'il n'est plus dans la collection. */
  parentName: string | null;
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
  // Une extension n'est jouable que si sa base est là.
  if (parent == null) return "orpheline";
  return "jouable";
}

/**
 * Extensions possédées qui ne peuvent pas être jouées, faute de posséder
 * le jeu de base. C'est le seul cas qui mérite une alerte : l'utilisateur
 * a dépensé de l'argent pour quelque chose d'inutilisable en l'état.
 */
export function findOrphanExtensions(
  games: ExtensionNode[],
): ExtensionIssue[] {
  const byId = new Map(games.map((g) => [g.id, g]));

  return games
    .filter((g) => g.parentGameId != null)
    .map((ext) => {
      const parent = byId.get(ext.parentGameId!) ?? null;
      return {
        extensionId: ext.id,
        extensionName: ext.name,
        status: statusOf(ext, parent),
        parentName: parent?.name ?? null,
      };
    })
    .filter((issue) => issue.status === "orpheline");
}
