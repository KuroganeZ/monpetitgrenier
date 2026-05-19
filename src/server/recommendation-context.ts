// Données contextuelles utilisées par la recommandation : historique de
// parties global. Permet à la reco de favoriser la nouveauté et la variété.
//
// Découplé du calcul pur dans lib/recommendation.ts pour garder ce dernier
// testable sans DB.

import "server-only";
import { db } from "@/lib/db";

export type RecommendationContext = {
  /** IDs des jeux marqués comme joués dans une des N dernières soirées passées. */
  recentlyPlayedGameIds: Set<string>;
  /** IDs des jeux qui ont été marqués comme joués au moins une fois. */
  playedAtLeastOnceIds: Set<string>;
};

const RECENT_NIGHTS_COUNT = 3;

export async function getRecommendationContext(): Promise<RecommendationContext> {
  const now = new Date();

  // Les N dernières soirées passées avec leurs jeux joués.
  const recentNights = await db.night.findMany({
    where: { date: { lt: now } },
    orderBy: { date: "desc" },
    take: RECENT_NIGHTS_COUNT,
    select: {
      nightGames: {
        where: { wasPlayed: true },
        select: { gameId: true },
      },
    },
  });
  const recentlyPlayedGameIds = new Set<string>(
    recentNights.flatMap((n) => n.nightGames.map((ng) => ng.gameId)),
  );

  // Tous les jeux qui ont été joués au moins une fois (toutes périodes).
  const playedRows = await db.nightGame.findMany({
    where: { wasPlayed: true },
    select: { gameId: true },
    distinct: ["gameId"],
  });
  const playedAtLeastOnceIds = new Set<string>(
    playedRows.map((r) => r.gameId),
  );

  return { recentlyPlayedGameIds, playedAtLeastOnceIds };
}
