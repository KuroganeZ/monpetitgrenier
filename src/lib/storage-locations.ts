// Rangements (Game.storageLocation) : renommer l'un d'eux, ou le fondre
// dans un autre (Paramètres → Ludothèque → Rangements).
//
// Renommer « placard » en « Étagère salon » alors que « Étagère salon »
// existe déjà, c'est fusionner les deux : tous les jeux du premier
// rejoignent le second. On compare sans tenir compte des majuscules
// (« étagère salon » rejoint « Étagère salon », et garde son orthographe),
// mais en gardant les accents : « etagere » et « étagère » restent deux
// rangements distincts, à fusionner à la main si on veut.
//
// Logique pure, testée : partagée par le composant (pour prévenir avant
// une fusion) et par la Server Action (qui décide pour de bon).

export type StorageLocation = { name: string; count: number };

export type StorageRenamePlan =
  /** Rien à faire : même nom, à la lettre près. */
  | { kind: "same" }
  /** Nouveau nom, jamais utilisé (ou seule la casse change). */
  | { kind: "rename"; target: string }
  /** Le nom désigne un autre rangement : les jeux le rejoignent. */
  | { kind: "merge"; target: string; targetCount: number };

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, "fr", { sensitivity: "accent" }) === 0;
}

/**
 * Que veut dire « renommer `from` en `to` » ? `to` est attendu déjà
 * nettoyé (trim, non vide : c'est le rôle du schéma Zod).
 */
export function planStorageRename(
  locations: StorageLocation[],
  from: string,
  to: string,
): StorageRenamePlan {
  if (from === to) return { kind: "same" };
  const other = locations.find((l) => l.name !== from && sameName(l.name, to));
  if (other) {
    return { kind: "merge", target: other.name, targetCount: other.count };
  }
  return { kind: "rename", target: to };
}

/** Rangements dans l'ordre alphabétique français (« É » avec les « E »). */
export function sortStorageLocations(
  locations: StorageLocation[],
): StorageLocation[] {
  return [...locations].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
