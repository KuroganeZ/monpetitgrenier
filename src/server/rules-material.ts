// Ce qu'on a pour réviser les règles de plusieurs jeux : guide, vidéos,
// livrets. Une lecture groupée, pour la page d'une soirée (« À réviser
// avant la soirée »), plutôt que trois requêtes par jeu.

import "server-only";
import { db } from "@/lib/db";
import { NO_MATERIAL, type RulesMaterial } from "@/lib/night-prep";

/** Par jeu : a-t-il un guide, combien de vidéos et de livrets. */
export async function listRulesMaterial(
  gameIds: string[],
): Promise<Map<string, RulesMaterial>> {
  const map = new Map<string, RulesMaterial>();
  if (gameIds.length === 0) return map;
  const where = { gameId: { in: gameIds } };
  const [guides, videos, rulebooks] = await Promise.all([
    db.rulesGuide.findMany({ where, select: { gameId: true } }),
    db.gameVideo.groupBy({ by: ["gameId"], where, _count: { _all: true } }),
    db.gameRulebook.groupBy({ by: ["gameId"], where, _count: { _all: true } }),
  ]);
  const entry = (id: string) => {
    let m = map.get(id);
    if (!m) map.set(id, (m = { ...NO_MATERIAL }));
    return m;
  };
  for (const row of guides) entry(row.gameId).hasGuide = true;
  for (const row of videos) entry(row.gameId).videoCount = row._count._all;
  for (const row of rulebooks) entry(row.gameId).rulebookCount = row._count._all;
  return map;
}
