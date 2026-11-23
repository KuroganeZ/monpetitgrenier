// Ce qu'on a pour réviser les règles de plusieurs jeux : guide, aide de jeu,
// vidéos, livrets. Une lecture groupée, pour la page d'une soirée (« À
// réviser avant la soirée »), plutôt que trois requêtes par jeu.

import "server-only";
import { db } from "@/lib/db";
import { PLAYER_AID_ENABLED } from "@/lib/features";
import { NO_MATERIAL, type RulesMaterial } from "@/lib/night-prep";
import { isPlayerAidEmpty, playerAidSchema } from "@/lib/validation/player-aid";

/** Par jeu : a-t-il une aide (non vide), combien de vidéos et de livrets. */
export async function listRulesMaterial(
  gameIds: string[],
): Promise<Map<string, RulesMaterial>> {
  const map = new Map<string, RulesMaterial>();
  if (gameIds.length === 0) return map;
  const where = { gameId: { in: gameIds } };
  const [aids, guides, videos, rulebooks] = await Promise.all([
    // Aide masquée (lib/features) : on ne la compte plus comme matériel.
    PLAYER_AID_ENABLED
      ? db.playerAid.findMany({ where, select: { gameId: true, content: true } })
      : Promise.resolve([]),
    db.rulesGuide.findMany({ where, select: { gameId: true } }),
    db.gameVideo.groupBy({ by: ["gameId"], where, _count: { _all: true } }),
    db.gameRulebook.groupBy({ by: ["gameId"], where, _count: { _all: true } }),
  ]);
  const entry = (id: string) => {
    let m = map.get(id);
    if (!m) map.set(id, (m = { ...NO_MATERIAL }));
    return m;
  };
  for (const row of aids) {
    const parsed = playerAidSchema.safeParse(row.content);
    if (parsed.success && !isPlayerAidEmpty(parsed.data)) entry(row.gameId).hasAid = true;
  }
  for (const row of guides) entry(row.gameId).hasGuide = true;
  for (const row of videos) entry(row.gameId).videoCount = row._count._all;
  for (const row of rulebooks) entry(row.gameId).rulebookCount = row._count._all;
  return map;
}
