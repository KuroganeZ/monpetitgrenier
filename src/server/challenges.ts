// Les défis de l'année (cf. lib/challenges) : ce qu'ils lisent en base.
//
// Trois requêtes légères (jeux, parties, soirées), sans les fiches
// entières : la page /defis et l'encart de l'accueil n'ont besoin que
// de dates et d'identifiants. Volume perso faible → tout est calculé
// en JS.

import "server-only";
import { db } from "@/lib/db";
import {
  computeChallenges,
  parisYear,
  type Challenge,
} from "@/lib/challenges";

export async function getChallenges(now: Date): Promise<Challenge[]> {
  const year = parisYear(now);
  const [games, plays, nights] = await Promise.all([
    // Les jeux partis restent : leurs parties de l'année comptent.
    db.game.findMany({
      where: { wishlist: false },
      select: {
        id: true,
        name: true,
        playedBefore: true,
        createdAt: true,
        parentGameId: true,
        partedAt: true,
        personalNote: { select: { rating: true } },
        loans: { where: { returnedAt: null }, select: { id: true } },
      },
    }),
    // Toutes les parties : « jamais joué » regarde aussi les années passées.
    db.play.findMany({ select: { gameId: true, playedAt: true } }),
    // Les soirées de l'année, à un jour près (le fuseau est réglé en JS).
    db.night.findMany({
      where: {
        date: {
          gte: new Date(Date.UTC(year - 1, 11, 31)),
          lt: new Date(Date.UTC(year + 1, 0, 2)),
        },
      },
      select: { id: true, title: true, date: true, datePending: true },
    }),
  ]);

  return computeChallenges({
    games: games.map((g) => ({
      id: g.id,
      name: g.name,
      rating: g.personalNote?.rating ?? null,
      playedBefore: g.playedBefore,
      createdAt: g.createdAt,
      isBase: g.parentGameId == null,
      inCollection: g.partedAt == null,
      onShelf: g.loans.length === 0,
    })),
    plays,
    nights,
    now,
  });
}
