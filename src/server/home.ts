// Données de l'accueil owner : prochaine soirée (avec jauge RSVP et jeu en
// tête des votes), dernière soirée passée, jeux « à ressortir » et compteurs.
// Une seule fonction, requêtes parallélisées — l'accueil ne fait qu'afficher.

import "server-only";
import { db } from "@/lib/db";
import { getRecommendationContext } from "@/server/recommendation-context";

export type HomeData = {
  nextNight: {
    id: string;
    title: string;
    date: Date;
    location: string | null;
    shareCode: string;
    yesCount: number;
    maybeCount: number;
    participantCount: number;
    gameCount: number;
    /** Jeu en tête des votes (null si aucun vote). */
    topGame: { name: string; voteCount: number } | null;
  } | null;
  lastNight: { id: string; title: string; date: Date } | null;
  /** Jeux possédés à (re)sortir : jamais joués d'abord, puis pas récents. */
  gamesToRevive: {
    id: string;
    name: string;
    imageUrl: string | null;
    neverPlayed: boolean;
  }[];
  counts: { collection: number; wishlist: number; upcoming: number; past: number };
};

const REVIVE_COUNT = 3;

export async function getHomeData(): Promise<HomeData> {
  const now = new Date();

  const [next, last, collection, wishlist, upcoming, past, context, games] =
    await Promise.all([
      db.night.findFirst({
        where: { date: { gte: now } },
        orderBy: { date: "asc" },
        include: {
          participants: { select: { rsvp: true } },
          nightGames: {
            include: {
              game: { select: { name: true } },
              votes: { select: { id: true } },
            },
          },
        },
      }),
      db.night.findFirst({
        where: { date: { lt: now } },
        orderBy: { date: "desc" },
        select: { id: true, title: true, date: true },
      }),
      db.game.count({ where: { wishlist: false } }),
      db.game.count({ where: { wishlist: true } }),
      db.night.count({ where: { date: { gte: now } } }),
      db.night.count({ where: { date: { lt: now } } }),
      getRecommendationContext(),
      db.game.findMany({
        where: { wishlist: false },
        select: { id: true, name: true, imageUrl: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  // À ressortir : jamais joués (les plus anciens en premier), complétés par
  // les joués-mais-pas-récemment. Les deux Sets viennent du même contexte
  // que la reco des soirées — une seule définition de « récent ».
  const revive = [
    ...games.filter((g) => !context.playedAtLeastOnceIds.has(g.id)),
    ...games.filter(
      (g) =>
        context.playedAtLeastOnceIds.has(g.id) &&
        !context.recentlyPlayedGameIds.has(g.id),
    ),
  ]
    .slice(0, REVIVE_COUNT)
    .map((g) => ({
      id: g.id,
      name: g.name,
      imageUrl: g.imageUrl,
      neverPlayed: !context.playedAtLeastOnceIds.has(g.id),
    }));

  let nextNight: HomeData["nextNight"] = null;
  if (next) {
    const topNg = [...next.nightGames].sort(
      (a, b) => b.votes.length - a.votes.length,
    )[0];
    nextNight = {
      id: next.id,
      title: next.title,
      date: next.date,
      location: next.location,
      shareCode: next.shareCode,
      yesCount: next.participants.filter((p) => p.rsvp === "YES").length,
      maybeCount: next.participants.filter((p) => p.rsvp === "MAYBE").length,
      participantCount: next.participants.length,
      gameCount: next.nightGames.length,
      topGame:
        topNg && topNg.votes.length > 0
          ? { name: topNg.game.name, voteCount: topNg.votes.length }
          : null,
    };
  }

  return {
    nextNight,
    lastNight: last,
    gamesToRevive: revive,
    counts: { collection, wishlist, upcoming, past },
  };
}
