// Les parties en direct laissées en plan sur ce téléphone — logique pure.
//
// Le compteur de points garde chaque partie en cours dans le navigateur,
// une entrée par jeu (clé `liveDraftKey`, cf. lib/rules-guide/party-hint).
// L'écran « Une partie » parcourt le stockage pour proposer « Reprendre ta
// partie de … » : ce module trie ce qu'il y trouve, sans toucher au
// stockage lui-même (le composant s'en charge, try/catch compris). Ainsi
// tout ce qui décide est testable sans navigateur.

import { elapsedLabel } from "@/lib/live-turn";
import { liveDraftKey } from "@/lib/rules-guide/party-hint";
import {
  liveDraftSummarySchema,
  type LiveDraftSummary,
} from "@/lib/validation/live-draft";

/** Le début commun des clés de brouillon : « mpg:partie-en-cours: ». */
const PREFIX = liveDraftKey("");

/** Une partie à reprendre, telle que la bannière l'affiche. */
export type LiveDraftInfo = {
  gameId: string;
  /** Joueurs nommés (ou lignes, si personne n'a encore de prénom). */
  players: number;
  /** La manche en cours, si le tour de jeu est suivi. */
  round: number | null;
  /** Le début de la partie (ISO), pour « commencée il y a 42 min ». */
  startedAt: string | null;
};

/** Le jeu d'une clé de brouillon, ou null pour toute autre clé. */
export function draftGameId(key: string): string | null {
  if (!key.startsWith(PREFIX)) return null;
  const id = key.slice(PREFIX.length);
  return id === "" ? null : id;
}

/** Le résumé d'un brouillon, ou null s'il est absent, abîmé ou vide. */
export function parseLiveDraft(raw: string | null): LiveDraftSummary | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = liveDraftSummarySchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/**
 * Les parties à reprendre parmi les entrées du stockage ([clé, valeur]),
 * la plus récente d'abord. Seuls les jeux connus (`knownIds` : ceux de la
 * collection) sont gardés : le brouillon d'un jeu supprimé depuis mènerait
 * à une page introuvable.
 */
export function findLiveDrafts(
  entries: ReadonlyArray<readonly [string, string | null]>,
  knownIds: ReadonlySet<string>,
): LiveDraftInfo[] {
  const drafts: LiveDraftInfo[] = [];
  for (const [key, raw] of entries) {
    const gameId = draftGameId(key);
    if (!gameId || !knownIds.has(gameId)) continue;
    const draft = parseLiveDraft(raw);
    if (!draft) continue;
    const named = draft.lines.filter((l) => l.name.trim() !== "").length;
    const startedAt =
      draft.startedAt && !Number.isNaN(Date.parse(draft.startedAt))
        ? draft.startedAt
        : null;
    drafts.push({
      gameId,
      players: named > 0 ? named : draft.lines.length,
      round: draft.turn?.round ?? null,
      startedAt,
    });
  }
  // Les plus récentes d'abord ; celles sans heure de début à la fin.
  return drafts.sort(
    (a, b) =>
      (b.startedAt ? Date.parse(b.startedAt) : 0) -
      (a.startedAt ? Date.parse(a.startedAt) : 0),
  );
}

/** « Manche 3 · 4 joueurs · commencée il y a 42 min » (morceaux connus seulement). */
export function liveDraftDetails(draft: LiveDraftInfo, nowMs: number): string {
  const elapsed = elapsedLabel(draft.startedAt, nowMs);
  return [
    draft.round ? `Manche ${draft.round}` : null,
    `${draft.players} joueur${draft.players > 1 ? "s" : ""}`,
    elapsed ? `commencée ${elapsed}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
