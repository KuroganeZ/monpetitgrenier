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

  // groupBy + _count pour avoir le total par gameId, trié.
  const grouped = await db.nightGame.groupBy({
    by: ["gameId"],
    where: {
      wasPlayed: true,
      night: dateFilter ? { date: dateFilter } : undefined,
    },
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
        wishlist: game.wishlist,
        playCount: g._count._all,
      };
    })
    .filter((g): g is GameLeaderboardEntry => g != null);
}

export type GuestLeaderboardEntry = {
  /** Nom affiché (graphie la plus récente vue pour ce groupe). */
  name: string;
  /** Nombre de soirées distinctes où l'invité a répondu YES. */
  nightCount: number;
};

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

  // Groupement par nom normalisé. On garde aussi la graphie la plus
  // récente pour l'affichage (au cas où le user ait changé la casse).
  const groups = new Map<
    string,
    { name: string; latestAt: Date; nightIds: Set<string> }
  >();
  for (const p of participants) {
    const key = p.name.trim().toLowerCase();
    if (key === "") continue;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        name: p.name,
        latestAt: p.joinedAt,
        nightIds: new Set([p.nightId]),
      });
    } else {
      existing.nightIds.add(p.nightId);
      if (p.joinedAt > existing.latestAt) {
        existing.latestAt = p.joinedAt;
        existing.name = p.name;
      }
    }
  }

  return [...groups.values()]
    .map((g) => ({ name: g.name, nightCount: g.nightIds.size }))
    .sort((a, b) => b.nightCount - a.nightCount)
    .slice(0, take);
}

export type WinnerLeaderboardEntry = {
  /** Nom affiché (graphie la plus récente). */
  name: string;
  /** Nombre de parties remportées sur la période. */
  winCount: number;
  /** Nombre total de parties jouées (wasPlayed=true) où ce participant
   *  était présent — utile pour calculer un % de victoire honnête. */
  totalPlays: number;
  /** Pourcentage 0..100 (entier arrondi). totalPlays=0 → 0. */
  winRate: number;
};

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

  // On charge en parallèle :
  //   - tous les NightGame joués sur la période avec leur winner
  //   - tous les Participants des soirées concernées (pour totalPlays)
  const [winnersByGame, allParticipants] = await Promise.all([
    db.nightGame.findMany({
      where: {
        wasPlayed: true,
        winnerParticipantId: { not: null },
        night: dateFilter ? { date: dateFilter } : undefined,
      },
      select: {
        nightId: true,
        winnerParticipant: { select: { name: true } },
      },
    }),
    db.participant.findMany({
      where: {
        rsvp: Rsvp.YES,
        night: dateFilter ? { date: dateFilter } : undefined,
      },
      select: { name: true, nightId: true, joinedAt: true },
    }),
  ]);

  // Comptage des victoires par nom normalisé.
  const wins = new Map<string, { name: string; latestAt: Date; count: number }>();
  for (const ng of winnersByGame) {
    if (!ng.winnerParticipant) continue;
    const key = ng.winnerParticipant.name.trim().toLowerCase();
    if (key === "") continue;
    const existing = wins.get(key);
    if (!existing) {
      wins.set(key, {
        name: ng.winnerParticipant.name,
        latestAt: new Date(0),
        count: 1,
      });
    } else {
      existing.count++;
    }
  }

  // Comptage des parties jouées par nom : pour chaque (name, nightId)
  // unique, on compte le nombre de NightGame wasPlayed=true de cette
  // soirée. C'est notre dénominateur pour le winRate.
  // Plus simple : on indexe les NightGame par nightId pour faire la
  // somme.
  const playedCountByNightId = new Map<string, number>();
  for (const ng of winnersByGame) {
    playedCountByNightId.set(
      ng.nightId,
      (playedCountByNightId.get(ng.nightId) ?? 0) + 1,
    );
  }
  // winnersByGame ne contient que les NightGame avec winner non-null.
  // Pour totalPlays plus précis, on devrait compter TOUS les wasPlayed
  // de la soirée, gagnant ou pas. Refetch avec une requête séparée :
  const allPlayedByNight = await db.nightGame.groupBy({
    by: ["nightId"],
    where: {
      wasPlayed: true,
      night: dateFilter ? { date: dateFilter } : undefined,
    },
    _count: { _all: true },
  });
  const totalPlayedByNightId = new Map<string, number>();
  for (const row of allPlayedByNight) {
    totalPlayedByNightId.set(row.nightId, row._count._all);
  }

  // Groupement des participants par nom normalisé pour cumuler totalPlays
  // = somme des parties jouées dans les soirées où ils étaient présents.
  const playsByName = new Map<
    string,
    { name: string; latestAt: Date; totalPlays: number }
  >();
  for (const p of allParticipants) {
    const key = p.name.trim().toLowerCase();
    if (key === "") continue;
    const playsInThisNight = totalPlayedByNightId.get(p.nightId) ?? 0;
    const existing = playsByName.get(key);
    if (!existing) {
      playsByName.set(key, {
        name: p.name,
        latestAt: p.joinedAt,
        totalPlays: playsInThisNight,
      });
    } else {
      existing.totalPlays += playsInThisNight;
      if (p.joinedAt > existing.latestAt) {
        existing.latestAt = p.joinedAt;
        existing.name = p.name;
      }
    }
  }

  // Merge : on émet une ligne par nom qui a au moins une victoire.
  const entries: WinnerLeaderboardEntry[] = [];
  for (const [key, w] of wins) {
    const plays = playsByName.get(key);
    const totalPlays = plays?.totalPlays ?? 0;
    const displayName = plays?.name ?? w.name;
    entries.push({
      name: displayName,
      winCount: w.count,
      totalPlays,
      winRate:
        totalPlays > 0
          ? Math.round((w.count / totalPlays) * 100)
          : 0,
    });
  }

  return entries
    .sort((a, b) => b.winCount - a.winCount)
    .slice(0, take);
}
