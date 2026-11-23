// Les chiffres de la rétrospective d'une année (page /retro/[annee] et
// ses images). Requêtes seulement : ce qu'on en raconte est décidé par
// lib/retro.ts.
//
// Les classements (jeux les plus joués, gagnants, invités présents) sont
// ceux de la page Classements, restreints à l'année civile : mêmes
// requêtes (server/leaderboard.ts), donc mêmes chiffres.

import "server-only";
import { Rsvp } from "@prisma/client";
import { db } from "@/lib/db";
import {
  pickBusiestNight,
  pickDiscovery,
  uniqueNames,
  yearBounds,
  type RetroData,
} from "@/lib/retro";
import {
  getMostPlayedGames,
  getMostPresentGuests,
  getMostWinningGuests,
} from "@/server/leaderboard";

/** Les soirées de l'année qui ont eu lieu : date choisie et passée. */
function pastNightsWhere(year: number, now: Date) {
  const { start, end } = yearBounds(year);
  return {
    datePending: false,
    date: { gte: start, lt: end < now ? end : now },
  };
}

/** Y a-t-il quoi raconter sur cette année ? (encart de l'accueil) */
export async function hasYearActivity(year: number, now: Date): Promise<boolean> {
  const { start, end } = yearBounds(year);
  const [plays, nights] = await Promise.all([
    db.play.count({ where: { playedAt: { gte: start, lt: end } } }),
    db.night.count({ where: pastNightsWhere(year, now) }),
  ]);
  return plays > 0 || nights > 0;
}

export async function getYearRetro(year: number, now: Date): Promise<RetroData> {
  const { start, end } = yearBounds(year);
  const inYear = { gte: start, lt: end };
  const period = { year };

  const [playCount, perGame, newGames, nights, topGames, winners, faithful] =
    await Promise.all([
      db.play.count({ where: { playedAt: inYear } }),
      db.play.groupBy({
        by: ["gameId"],
        where: { playedAt: inYear },
        _count: { _all: true },
      }),
      db.game.count({
        where: { createdAt: inYear, wishlist: false, parentGameId: null },
      }),
      db.night.findMany({
        where: pastNightsWhere(year, now),
        select: {
          title: true,
          date: true,
          participants: {
            where: { rsvp: Rsvp.YES },
            orderBy: { joinedAt: "asc" },
            select: { name: true, player: { select: { name: true } } },
          },
          _count: { select: { nightGames: { where: { wasPlayed: true } } } },
        },
      }),
      getMostPlayedGames(period, 3),
      getMostWinningGuests(period, 3),
      getMostPresentGuests(period, 3),
    ]);

  // La découverte : la toute première partie de chaque jeu sorti cette
  // année, pour garder ceux dont elle tombe dans l'année.
  const gameIds = perGame.map((g) => g.gameId);
  const [firstPlays, games] = gameIds.length
    ? await Promise.all([
        db.play.groupBy({
          by: ["gameId"],
          where: { gameId: { in: gameIds } },
          _min: { playedAt: true },
        }),
        db.game.findMany({
          where: { id: { in: gameIds } },
          select: {
            id: true,
            name: true,
            imageUrl: true,
            thumbnailUrl: true,
            playedBefore: true,
          },
        }),
      ])
    : [[], []];
  const firstById = new Map(firstPlays.map((f) => [f.gameId, f._min.playedAt]));
  const countById = new Map(perGame.map((g) => [g.gameId, g._count._all]));

  return {
    year,
    playCount,
    nightCount: nights.length,
    distinctGames: perGame.length,
    newGames,
    topGames: topGames.map((g) => ({
      name: g.name,
      cover: g.imageUrl ?? g.thumbnailUrl,
      playCount: g.playCount,
    })),
    winners,
    busiestNight: pickBusiestNight(
      nights.map((n) => ({
        title: n.title,
        date: n.date,
        // Le prénom du carnet quand l'invité y est rattaché.
        people: uniqueNames(n.participants.map((p) => p.player?.name ?? p.name)),
        gamesPlayed: n._count.nightGames,
      })),
    ),
    discovery: pickDiscovery(
      games.flatMap((g) => {
        const first = firstById.get(g.id);
        if (!first) return [];
        return [
          {
            name: g.name,
            cover: g.imageUrl ?? g.thumbnailUrl,
            firstPlayedAt: first,
            playCount: countById.get(g.id) ?? 0,
            playedBefore: g.playedBefore,
          },
        ];
      }),
      year,
    ),
    faithful,
  };
}
