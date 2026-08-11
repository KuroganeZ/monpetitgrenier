// Données contextuelles utilisées par la recommandation : historique de
// parties global. Permet à la reco de favoriser la nouveauté et la variété.
//
// Source : le journal Play (soirée + hors soirée), via src/server/plays.
// Découplé du calcul pur dans lib/recommendation.ts pour garder ce dernier
// testable sans DB.

import "server-only";
import {
  getPlayedAtLeastOnceIds,
  getRecentlyPlayedGameIds,
} from "@/server/plays";

export type RecommendationContext = {
  /** IDs des jeux joués lors des derniers jours de jeu (voir plays.ts). */
  recentlyPlayedGameIds: Set<string>;
  /** IDs des jeux joués au moins une fois (toutes périodes). */
  playedAtLeastOnceIds: Set<string>;
};

export async function getRecommendationContext(): Promise<RecommendationContext> {
  const [recentlyPlayedGameIds, playedAtLeastOnceIds] = await Promise.all([
    getRecentlyPlayedGameIds(),
    getPlayedAtLeastOnceIds(),
  ]);
  return { recentlyPlayedGameIds, playedAtLeastOnceIds };
}
