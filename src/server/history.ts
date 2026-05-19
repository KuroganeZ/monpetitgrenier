// Accès serveur aux statistiques d'historique de parties.
// S'appuie sur NightGame.wasPlayed (rempli a posteriori par l'owner).

import "server-only";
import { db } from "@/lib/db";

export type TopPlayedGame = {
  gameId: string;
  gameName: string;
  imageUrl: string | null;
  playCount: number;
};

export type PlaySession = {
  nightGameId: string;
  gameId: string;
  gameName: string;
  imageUrl: string | null;
  nightId: string;
  nightTitle: string;
  nightDate: Date;
};

/** Top jeux les plus joués, triés par nombre de parties décroissant. */
export async function getTopPlayedGames(limit = 10): Promise<TopPlayedGame[]> {
  // Groupby sur gameId avec count, joint sur Game pour récupérer le nom.
  const grouped = await db.nightGame.groupBy({
    by: ["gameId"],
    where: { wasPlayed: true },
    _count: { _all: true },
    orderBy: { _count: { gameId: "desc" } },
    take: limit,
  });
  if (grouped.length === 0) return [];

  const games = await db.game.findMany({
    where: { id: { in: grouped.map((g) => g.gameId) } },
    select: { id: true, name: true, imageUrl: true },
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
        playCount: g._count._all,
      } satisfies TopPlayedGame;
    })
    .filter((x): x is TopPlayedGame => x !== null);
}

/** Dernières parties enregistrées, chronologique inverse (récentes d'abord). */
export async function getRecentPlaySessions(
  limit = 20,
): Promise<PlaySession[]> {
  const rows = await db.nightGame.findMany({
    where: { wasPlayed: true },
    include: {
      game: { select: { id: true, name: true, imageUrl: true } },
      night: { select: { id: true, title: true, date: true } },
    },
    orderBy: { night: { date: "desc" } },
    take: limit,
  });
  return rows.map((r) => ({
    nightGameId: r.id,
    gameId: r.game.id,
    gameName: r.game.name,
    imageUrl: r.game.imageUrl,
    nightId: r.night.id,
    nightTitle: r.night.title,
    nightDate: r.night.date,
  }));
}

/** Compte combien de fois un jeu donné a été joué. */
export async function getGamePlayCount(gameId: string): Promise<number> {
  return db.nightGame.count({
    where: { gameId, wasPlayed: true },
  });
}
