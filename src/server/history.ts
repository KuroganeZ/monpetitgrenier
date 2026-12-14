// Accès serveur aux statistiques d'historique de parties.
// Source : le journal Play — soirées ET parties du quotidien.

import "server-only";
import type { PlayContext } from "@prisma/client";
import { db } from "@/lib/db";

export type TopPlayedGame = {
  gameId: string;
  gameName: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  playCount: number;
};

export type PlaySession = {
  playId: string;
  gameId: string;
  gameName: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  playedAt: Date;
  context: PlayContext;
  /** Non-null si la partie vient d'une soirée. */
  nightId: string | null;
  nightTitle: string | null;
};

/** Top jeux les plus joués, triés par nombre de parties décroissant. */
export async function getTopPlayedGames(limit = 10): Promise<TopPlayedGame[]> {
  const grouped = await db.play.groupBy({
    by: ["gameId"],
    _count: { _all: true },
    orderBy: { _count: { gameId: "desc" } },
    take: limit,
  });
  if (grouped.length === 0) return [];

  const games = await db.game.findMany({
    where: { id: { in: grouped.map((g) => g.gameId) } },
    select: { id: true, name: true, imageUrl: true, thumbnailUrl: true },
  });
  const byId = new Map(games.map((g) => [g.id, g]));

  return grouped
    .map((g) => {
      const game = byId.get(g.gameId);
      if (!game) return null;
      return {
        gameId: g.gameId,
        gameName: game.name,
        imageUrl: game.imageUrl,
        thumbnailUrl: game.thumbnailUrl,
        playCount: g._count._all,
      } satisfies TopPlayedGame;
    })
    .filter((x): x is TopPlayedGame => x !== null);
}

/** Dernières parties enregistrées, chronologique inverse (récentes d'abord). */
export async function getRecentPlaySessions(
  limit = 20,
): Promise<PlaySession[]> {
  const rows = await db.play.findMany({
    orderBy: { playedAt: "desc" },
    take: limit,
    select: {
      id: true,
      playedAt: true,
      context: true,
      nightId: true,
      game: {
        select: { id: true, name: true, imageUrl: true, thumbnailUrl: true },
      },
      night: { select: { title: true } },
    },
  });
  return rows.map((r) => ({
    playId: r.id,
    gameId: r.game.id,
    gameName: r.game.name,
    imageUrl: r.game.imageUrl,
    thumbnailUrl: r.game.thumbnailUrl,
    playedAt: r.playedAt,
    context: r.context,
    nightId: r.nightId,
    nightTitle: r.night?.title ?? null,
  }));
}

export function journalTitles() {
  return db.game.findMany({
    where: { journalKey: { not: null }, plays: { some: {} } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, journalKey: true },
  });
}

export async function journalTimeline() {
  const rows = await db.play.findMany({
    orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
    select: {
      id: true, originalGameId: true, gameId: true, durationSeconds: true, roundCount: true, playedAt: true, context: true, memory: true, playersCount: true,
      game: { select: { name: true, journalKey: true, imageUrl: true, thumbnailUrl: true } },
      night: { select: { id: true, title: true } },
      scores: {
        orderBy: { won: "desc" },
        select: { score: true, won: true, player: { select: { name: true } } },
      },
    },
  });
  return rows.map(({ game, ...row }) => ({
    ...row, attached: !!row.originalGameId, gameName: game.name, outside: game.journalKey !== null,
    imageUrl: game.imageUrl, thumbnailUrl: game.thumbnailUrl,
  }));
}
