// Accès serveur au journal de parties (Play). Seul module autorisé à
// toucher Prisma pour cette entité.
//
// Play est la source de vérité de l'historique de jeu : parties de soirée
// (créées par le couplage NightGame → Play, livrable 1c) ET parties hors
// soirée loggées à la main. Les stats (getGamePlayStats,
// getRecommendationContext) lisent ici, pas NightGame.wasPlayed.

import "server-only";
import type { PlayContext } from "@prisma/client";
import { db } from "@/lib/db";

export type PlayEntry = {
  id: string;
  playedAt: Date;
  playersCount: number | null;
  context: PlayContext;
  /** Non-null si la partie provient d'une soirée (titre pour l'affichage). */
  nightId: string | null;
  nightTitle: string | null;
  /**
   * La feuille de score : qui a joué, son score (null en coopératif ou
   * non saisi) et qui a gagné. Vainqueurs d'abord, puis meilleur score.
   */
  scores: PlayEntryScore[];
};

export type PlayEntryScore = {
  playerId: string;
  name: string;
  score: number | null;
  won: boolean;
};

/** Vainqueurs d'abord, puis meilleur score (sans score en dernier), puis nom. */
function byResult(a: PlayEntryScore, b: PlayEntryScore): number {
  if (a.won !== b.won) return a.won ? -1 : 1;
  if (a.score !== b.score) {
    if (a.score == null) return 1;
    if (b.score == null) return -1;
    return b.score - a.score;
  }
  return a.name.localeCompare(b.name, "fr");
}

/** Journal des parties d'un jeu, la plus récente d'abord. */
export async function listPlays(gameId: string): Promise<PlayEntry[]> {
  const rows = await db.play.findMany({
    where: { gameId },
    orderBy: { playedAt: "desc" },
    select: {
      id: true,
      playedAt: true,
      playersCount: true,
      context: true,
      nightId: true,
      night: { select: { title: true } },
      scores: {
        select: {
          playerId: true,
          score: true,
          won: true,
          player: { select: { name: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    playedAt: r.playedAt,
    playersCount: r.playersCount,
    context: r.context,
    nightId: r.nightId,
    nightTitle: r.night?.title ?? null,
    scores: r.scores
      .map((s) => ({
        playerId: s.playerId,
        name: s.player.name,
        score: s.score,
        won: s.won,
      }))
      .sort(byResult),
  }));
}

export type PlayAggregate = { playCount: number; lastPlayedAt: Date };

/**
 * Agrégats du journal par jeu, en UNE requête : nombre de parties et date
 * de la dernière. Les jeux jamais joués sont absents de la Map (pas de
 * ligne Play) — l'appelant traite l'absence comme « jamais sorti ».
 */
export async function getPlayAggregates(): Promise<Map<string, PlayAggregate>> {
  const rows = await db.play.groupBy({
    by: ["gameId"],
    _count: { _all: true },
    _max: { playedAt: true },
  });
  const map = new Map<string, PlayAggregate>();
  for (const r of rows) {
    if (r._max.playedAt == null) continue;
    map.set(r.gameId, {
      playCount: r._count._all,
      lastPlayedAt: r._max.playedAt,
    });
  }
  return map;
}

/**
 * Nombre de joueurs le plus fréquent dans le journal (le mode, pas la
 * moyenne : « on est souvent 4 » est plus utile qu'un 3,7 qui ne
 * correspond à aucune soirée réelle). null si aucune partie n'a de
 * nombre de joueurs saisi.
 *
 * Sert à pré-remplir « Ce soir ? » avec la configuration habituelle.
 */
export async function getTypicalPlayersCount(): Promise<number | null> {
  const rows = await db.play.groupBy({
    by: ["playersCount"],
    where: { playersCount: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { playersCount: "desc" } },
    take: 1,
  });
  return rows[0]?.playersCount ?? null;
}

/**
 * Dates de toutes les parties du journal, les plus récentes d'abord.
 * Sert aux calculs de rythme (cf. lib/insights) qui doivent compter des
 * parties, pas des jeux. Volume perso faible → pas de pagination.
 */
export async function listPlayDates(): Promise<Date[]> {
  const rows = await db.play.findMany({
    orderBy: { playedAt: "desc" },
    select: { playedAt: true },
  });
  return rows.map((r) => r.playedAt);
}

/** Nombre total de parties d'un jeu (soirée + hors soirée). */
export async function getPlayCount(gameId: string): Promise<number> {
  return db.play.count({ where: { gameId } });
}

/** Date de la dernière partie d'un jeu, ou null si jamais joué. */
export async function getLastPlayedAt(gameId: string): Promise<Date | null> {
  const row = await db.play.findFirst({
    where: { gameId },
    orderBy: { playedAt: "desc" },
    select: { playedAt: true },
  });
  return row?.playedAt ?? null;
}

/**
 * IDs de tous les jeux joués au moins une fois (toutes périodes) : ceux
 * qui ont une partie au journal, plus ceux marqués « j'y ai déjà joué »
 * sans date (Game.playedBefore). C'est l'inverse de « jamais sorti ».
 */
export async function getPlayedAtLeastOnceIds(): Promise<Set<string>> {
  const [rows, before] = await Promise.all([
    db.play.findMany({
      select: { gameId: true },
      distinct: ["gameId"],
    }),
    db.game.findMany({
      where: { playedBefore: true },
      select: { id: true },
    }),
  ]);
  return new Set([...rows.map((r) => r.gameId), ...before.map((g) => g.id)]);
}

/**
 * IDs des jeux joués lors des `recentDays` derniers JOURS de jeu (pas des
 * N derniers jours calendaires) : généralise l'ancien « 3 dernières
 * soirées » aux parties hors soirée. Sert à la reco pour favoriser la
 * variété (un jeu récent est repoussé). Volume perso faible → tri en JS.
 */
export async function getRecentlyPlayedGameIds(
  recentDays = 3,
): Promise<Set<string>> {
  const rows = await db.play.findMany({
    orderBy: { playedAt: "desc" },
    select: { gameId: true, playedAt: true },
  });
  const days = new Set<string>();
  const ids = new Set<string>();
  for (const r of rows) {
    const day = r.playedAt.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
    if (!days.has(day)) {
      if (days.size >= recentDays) break;
      days.add(day);
    }
    ids.add(r.gameId);
  }
  return ids;
}

/**
 * Enregistre une partie hors soirée. L'input doit être déjà validé (Zod)
 * par l'appelant (Server Action). Le contexte SOIREE est réservé au
 * couplage soirée (livrable 1c) — pas passé par ici.
 */
export async function createPlay(
  gameId: string,
  input: { playedAt: Date; playersCount: number | null; context: PlayContext },
  client: import("@prisma/client").Prisma.TransactionClient = db,
): Promise<{ id: string }> {
  const created = await client.play.create({
    data: {
      gameId,
      playedAt: input.playedAt,
      playersCount: input.playersCount,
      context: input.context,
    },
    select: { id: true },
  });
  return created;
}

/**
 * Supprime une entrée du journal. Retourne false si l'entrée n'existe pas
 * ou provient d'une soirée (une partie de soirée se dé-marque depuis la
 * soiree, pas depuis le journal — on ne la supprime pas ici).
 */
export async function deletePlay(id: string): Promise<boolean> {
  const play = await db.play.findUnique({
    where: { id },
    select: { nightId: true },
  });
  if (!play || play.nightId != null) return false;
  await db.play.delete({ where: { id } });
  return true;
}

/** Lecture légère de la synthèse : les durées sont celles du journal,
 * jamais celles indiquées par l'éditeur sur la fiche. */
export async function listBilanPlays(): Promise<import("@/lib/bilan").BilanPlay[]> {
  return db.play.findMany({
    select: {
      gameId: true, playedAt: true, durationSeconds: true,
      game: { select: { name: true, imageUrl: true, thumbnailUrl: true } },
    },
  });
}
