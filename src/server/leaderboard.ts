// Accès serveur aux classements. SEUL module autorisé à toucher Prisma
// pour les requêtes du leaderboard.
//
// Conventions :
//   - Toutes les requêtes acceptent un `period` (tout temps / année /
//     3 derniers mois) qui restreint Night.date.
//   - Top N = 10 par défaut. Configurable si besoin.

import "server-only";
import type { Prisma } from "@prisma/client";
import { Rsvp } from "@prisma/client";
import { db } from "@/lib/db";
import {
  aggregatePresentGuests,
  rankPlayerWinners,
  type GuestLeaderboardEntry,
  type WinnerLeaderboardEntry,
} from "@/lib/leaderboard-aggregate";

// L'agrégation pure (groupement par nom, winRate borné) est dans
// leaderboard-aggregate.ts (testable, sans DB). Ce module gère les
// requêtes Prisma puis délègue le calcul.
export type { GuestLeaderboardEntry, WinnerLeaderboardEntry };

export type LeaderboardPeriod = "all" | "year" | "3months";
/** Une année civile entière, pour la rétrospective (server/retro.ts). */
export type CalendarYear = { year: number };
type Period = LeaderboardPeriod | CalendarYear;

/**
 * Construit le filtre de date sur Night.date selon la période choisie.
 * Retourne `undefined` pour "tout temps" (pas de filtre).
 */
export function nightDateFilter(
  period: Period,
): Prisma.DateTimeFilter | undefined {
  if (period === "all") return undefined;
  if (typeof period === "object") {
    return {
      gte: new Date(period.year, 0, 1),
      lt: new Date(period.year + 1, 0, 1),
    };
  }
  const now = new Date();
  if (period === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    return { gte: start };
  }
  if (period === "3months") {
    const start = new Date(now);
    start.setMonth(start.getMonth() - 3);
    return { gte: start };
  }
  return undefined;
}

export type GameLeaderboardEntry = {
  gameId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  playCount: number;
};

/**
 * Top des jeux les plus joués sur la période.
 *
 * On compte les NightGame avec `wasPlayed = true` dont la Night a une
 * date dans la période. Tri descendant par compteur.
 */
export async function getMostPlayedGames(
  period: Period,
  take = 10,
): Promise<GameLeaderboardEntry[]> {
  const dateFilter = nightDateFilter(period);

  // Le journal des parties (Play) fait foi, comme sur la page Historique :
  // il contient les parties de soirée ET celles notées à la maison. Avant,
  // seuls les jeux cochés « joué » en soirée comptaient, et Primal
  // affichait « 1 fois » ici et « 3 fois » dans l'historique.
  const grouped = await db.play.groupBy({
    by: ["gameId"],
    where: dateFilter ? { playedAt: dateFilter } : undefined,
    _count: { _all: true },
    orderBy: { _count: { gameId: "desc" } },
    take,
  });

  if (grouped.length === 0) return [];

  // Fetch les détails des jeux retenus en une seule requête.
  const gameIds = grouped.map((g) => g.gameId);
  const games = await db.game.findMany({
    where: { id: { in: gameIds } },
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      thumbnailUrl: true,
    },
  });
  const byId = new Map(games.map((g) => [g.id, g]));

  // On préserve l'ordre du groupBy (tri par compteur).
  return grouped
    .map((g) => {
      const game = byId.get(g.gameId);
      if (!game) return null;
      return {
        gameId: game.id,
        name: game.name,
        slug: game.slug,
        imageUrl: game.imageUrl,
        thumbnailUrl: game.thumbnailUrl,
        playCount: g._count._all,
      };
    })
    .filter((g): g is GameLeaderboardEntry => g != null);
}

/**
 * Top des invités les plus présents sur la période.
 *
 * Comme on n'a pas d'identifiant stable des invités (cookieId change si
 * l'utilisateur efface ses cookies), on groupe par nom normalisé
 * (trim + lowercase). Compromis simple qui fonctionne tant que tes
 * invités ont des prénoms distincts.
 *
 * Le compteur est le nombre de SOIRÉES distinctes (pas le nombre de
 * Participant.row) — un même invité revenu sur 5 soirées = score 5.
 */
export async function getMostPresentGuests(
  period: Period,
  take = 10,
): Promise<GuestLeaderboardEntry[]> {
  const dateFilter = nightDateFilter(period);

  const participants = await db.participant.findMany({
    where: {
      rsvp: Rsvp.YES,
      night: dateFilter ? { date: dateFilter } : undefined,
    },
    select: {
      name: true,
      nightId: true,
      joinedAt: true,
      player: { select: { name: true } },
    },
  });

  // Le prénom du carnet quand l'invité y est rattaché : « Nico » réuni à
  // la fiche « Nicolas » compte comme Nicolas.
  return aggregatePresentGuests(
    participants.map((p) => ({ ...p, name: p.player?.name ?? p.name })),
    take,
  );
}

/**
 * Top des gagnants sur la période, d'après le journal des parties : les
 * victoires et les parties de chaque ami du carnet, soirées et parties à
 * la maison confondues. Ce sont les mêmes chiffres que « Mes amis ».
 */
export async function getMostWinningGuests(
  period: Period,
  take = 10,
  gameId?: string,
): Promise<(WinnerLeaderboardEntry & { playerId: string })[]> {
  const dateFilter = nightDateFilter(period);
  const where = { play: { playedAt: dateFilter, gameId } };

  const [totals, wins] = await Promise.all([
    db.playScore.groupBy({ by: ["playerId"], where, _count: { _all: true } }),
    db.playScore.groupBy({
      by: ["playerId"],
      where: { ...where, won: true },
      _count: { _all: true },
    }),
  ]);
  if (wins.length === 0) return [];

  const players = await db.player.findMany({
    where: { id: { in: wins.map((w) => w.playerId) } },
    select: { id: true, name: true },
  });
  const winsById = new Map(wins.map((w) => [w.playerId, w._count._all]));
  const totalById = new Map(totals.map((t) => [t.playerId, t._count._all]));

  const ids = new Map(players.map(p => [p.name, p.id]));
  return rankPlayerWinners(
    players.map((p) => ({
      name: p.name,
      winCount: winsById.get(p.id) ?? 0,
      totalPlays: totalById.get(p.id) ?? 0,
    })),
    take,
  ).map(entry => ({ ...entry, playerId: ids.get(entry.name)! }));
}

export async function rankingGames() {
  const games = await db.game.findMany({
    where: { plays: { some: { scores: { some: {} } } } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, journalKey: true },
  });
  return games.map(g => ({ id: g.id, name: g.name, outside: !!g.journalKey }));
}
