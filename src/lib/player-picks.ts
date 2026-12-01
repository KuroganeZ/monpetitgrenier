// Choisir les joueurs d'une partie — logique pure.
//
// Le carnet (tous les amis déjà croisés) se touche au lieu de se taper, et
// une « tablée » (les joueurs d'une partie ou d'une soirée récente) se
// reprend d'un coup. Les prénoms se comparent comme dans le carnet :
// « Chloé » = « chloe » (normalizePlayerName).

import { normalizePlayerName as nameKey } from "@/lib/player-name";

/** Une tablée toute prête : « Soirée du 28 nov. » et ses joueurs. */
export type PlayerTable = { label: string; names: string[] };

/** Les amis du carnet qui ne sont pas encore dans la partie. */
export function remainingNames(known: string[], current: string[]): string[] {
  const taken = new Set(current.map(nameKey).filter(Boolean));
  return known.filter((n) => !taken.has(nameKey(n)));
}

/**
 * Ajoute un prénom : dans la première ligne vide s'il y en a une, sinon
 * dans une nouvelle ligne (`blank`). Déjà là : rien ne change.
 */
export function addName<L extends { name: string }>(lines: L[], name: string, blank: () => L): L[] {
  if (lines.some((l) => nameKey(l.name) === nameKey(name))) return lines;
  const empty = lines.findIndex((l) => l.name.trim() === "");
  if (empty >= 0) return lines.map((l, i) => (i === empty ? { ...l, name } : l));
  return [...lines, { ...blank(), name }];
}

/** La tablée en place, à la place des lignes actuelles. */
export function tableLines<L extends { name: string }>(names: string[], blank: () => L): L[] {
  return names.map((name) => ({ ...blank(), name }));
}

/**
 * Les tablées à proposer : sans doublon (même groupe de joueurs, dans
 * n'importe quel ordre), sans tablée d'un seul joueur, et sans celle qui
 * est déjà en place.
 */
export function distinctTables(tables: PlayerTable[], current: string[]): PlayerTable[] {
  const signature = (names: string[]) => names.map(nameKey).filter(Boolean).sort().join("|");
  const seen = new Set([signature(current)]);
  const out: PlayerTable[] = [];
  for (const t of tables) {
    const sig = signature(t.names);
    if (t.names.length < 2 || seen.has(sig)) continue;
    seen.add(sig);
    out.push(t);
  }
  return out;
}
