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
  aggregateWinningGuests,
  type GuestLeaderboardEntry,
  type WinnerLeaderboardEntry,
} from "@/lib/leaderboard-aggregate";

// L'agrégation pure (groupement par nom, winRate borné) est dans
// leaderboard-aggregate.ts (testable, sans DB). Ce module gère les
// requêtes Prisma puis délègue le calcul.
export type { GuestLeaderboardEntry, WinnerLeaderboardEntry };

export type LeaderboardPeriod = "all" | "year" | "3months";

/**
 * Construit le filtre de date sur Night.date selon la période choisie.
 * Retourne `undefined` pour "tout temps" (pas de filtre).
 */
function nightDateFilter(
  period: LeaderboardPeriod,
): Prisma.DateTimeFilter | undefined {
  if (period === "all") return undefined;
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
  wishlist: boolean;
  playCount: number;
};

/**
 * Top des jeux les plus joués sur la période.
 *
 * On compte les NightGame avec `wasPlayed = true` dont la Night a une
 * date dans la période. Tri descendant par compteur.
 */
export async function getMostPlayedGames(
  period: LeaderboardPeriod,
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
      wishlist: true,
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
        wishlist: game.wishlist,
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
  period: LeaderboardPeriod,
  take = 10,
): Promise<GuestLeaderboardEntry[]> {
  const dateFilter = nightDateFilter(period);

  const participants = await db.participant.findMany({
    where: {
      rsvp: Rsvp.YES,
      night: dateFilter ? { date: dateFilter } : undefined,
    },
    select: { name: true, nightId: true, joinedAt: true },
  });

  return aggregatePresentGuests(participants, take);
}

/**
 * Top des invités qui ont gagné le plus de parties sur la période.
 *
 * Comme pour getMostPresentGuests, on groupe par nom normalisé (trim +
 * lowercase) car on n'a pas d'identifiant stable des invités.
 *
 * Le tri principal est sur winCount (nombre absolu de victoires), pas
 * sur winRate, parce qu'un invité présent 1 fois avec 1 victoire aurait
 * 100% et écraserait les vrais habitués. winRate est calculé en bonus
 * pour l'affichage.
 *
 * totalPlays = nombre de NightGame (wasPlayed=true) où ce participant
 * (par nom normalisé) faisait partie de la soirée — pas forcément qu'il
 * a joué à ce jeu précis (on ne tracke pas la présence par jeu).
 * Approximation acceptable pour le MVP.
 */
export async function getMostWinningGuests(
  period: LeaderboardPeriod,
  take = 10,
): Promise<WinnerLeaderboardEntry[]> {
  const dateFilter = nightDateFilter(period);

  // On charge les 3 requêtes en parallèle (mutuellement indépendantes) :
  //   - tous les NightGame joués sur la période avec leur winner
  //   - tous les participants présents (YES ou MAYBE) des soirées
  //   - le nombre de parties jouées par soirée (dénominateur du winRate)
  const [winnersByGame, allParticipants, allPlayedByNight] = await Promise.all([
    db.nightGame.findMany({
      where: {
        wasPlayed: true,
        winnerParticipantId: { not: null },
        night: dateFilter ? { date: dateFilter } : undefined,
      },
      select: {
        winnerParticipant: { select: { name: true } },
      },
    }),
    db.participant.findMany({
      // YES + MAYBE : un gagnant peut avoir répondu « Peut-être » (le dialog
      // « Noter la partie » propose YES et MAYBE). En ne comptant que les
      // YES, ses soirées MAYBE manquaient au dénominateur et le winRate
      // pouvait dépasser 100%.
      where: {
        rsvp: { in: [Rsvp.YES, Rsvp.MAYBE] },
        night: dateFilter ? { date: dateFilter } : undefined,
      },
      select: { name: true, nightId: true, joinedAt: true },
    }),
    db.nightGame.groupBy({
      by: ["nightId"],
      where: {
        wasPlayed: true,
        night: dateFilter ? { date: dateFilter } : undefined,
      },
      _count: { _all: true },
    }),
  ]);

  return aggregateWinningGuests(
    winnersByGame,
    allParticipants,
    allPlayedByNight.map((row) => ({
      nightId: row.nightId,
      count: row._count._all,
    })),
    take,
  );
}
