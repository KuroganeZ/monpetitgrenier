// L'écran « Une partie » (choix du jeu) — logique pure.
//
// Deux portes, gardées dans l'URL (?mode=direct ou ?mode=fini) : compter
// les points en direct, téléphone sur la table, ou saisir une partie déjà
// finie. « Direct » par défaut : c'est le mode qui sert à table, et celui
// qui était le plus caché (une petite icône au bout de chaque ligne).
//
// Ici aussi : les jeux joués récemment, la recherche sans accents, et le
// record de chaque jeu tiré d'une seule lecture du journal des scores.

import type { ScoreDirection } from "@prisma/client";
import { fold } from "@/lib/rules-guide/search";

export type PlayMode = "direct" | "fini";

/** Le mode lu dans l'URL ; toute autre valeur revient au direct. */
export function parsePlayMode(value: string | undefined): PlayMode {
  return value === "fini" ? "fini" : "direct";
}

/** Où mène un jeu selon le mode : le compteur, ou la feuille « déjà fini ». */
export function playHref(mode: PlayMode, gameId: string): string {
  return mode === "direct"
    ? `/parties/en-cours?jeu=${gameId}`
    : `/parties/nouvelle?jeu=${gameId}`;
}

/** L'autre mode : l'accès secondaire de chaque ligne. */
export function otherMode(mode: PlayMode): PlayMode {
  return mode === "direct" ? "fini" : "direct";
}

/** La recherche : sans casse ni accents (« eclipse » trouve « Éclipse »). */
export function matchesQuery(name: string, query: string): boolean {
  const q = fold(query.trim());
  return q === "" || fold(name).includes(q);
}

/**
 * Les `limit` jeux joués le plus récemment, d'après la date de dernière
 * partie de chacun (une Map sans les jeux jamais joués).
 */
export function pickRecentGames<G extends { id: string }>(
  games: G[],
  lastPlayed: ReadonlyMap<string, { lastPlayedAt: Date }>,
  limit = 6,
): G[] {
  return games
    .filter((g) => lastPlayed.has(g.id))
    .sort(
      (a, b) =>
        lastPlayed.get(b.id)!.lastPlayedAt.getTime() -
        lastPlayed.get(a.id)!.lastPlayedAt.getTime(),
    )
    .slice(0, limit);
}

export type ScoreRow = {
  gameId: string;
  score: number;
  playedAt: Date;
  playerName: string;
};

export type BestScore = { playerName: string; score: number };

/**
 * Le record de chaque jeu, en un passage sur toutes les lignes de score :
 * le meilleur score selon le sens de victoire du jeu, et à égalité le plus
 * ancien (celui qui l'a fait d'abord). Même règle que getGameRecord
 * (server/players.ts), pour un seul jeu. Pas de record pour un jeu
 * coopératif, ni pour un jeu dont on ne connaît pas le sens.
 */
export function pickRecords(
  rows: ScoreRow[],
  directions: ReadonlyMap<string, ScoreDirection>,
): Map<string, BestScore> {
  const best = new Map<string, ScoreRow>();
  for (const row of rows) {
    const direction = directions.get(row.gameId);
    if (!direction || direction === "COOP") continue;
    const current = best.get(row.gameId);
    const better =
      !current ||
      (direction === "LOWEST" ? row.score < current.score : row.score > current.score) ||
      (row.score === current.score && row.playedAt < current.playedAt);
    if (better) best.set(row.gameId, row);
  }
  return new Map(
    [...best].map(([id, r]) => [id, { playerName: r.playerName, score: r.score }]),
  );
}
