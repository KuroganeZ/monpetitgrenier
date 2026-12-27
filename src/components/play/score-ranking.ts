// Display-only competition ranks. The stored winners and score direction
// still come from the existing server-side score logic.
import type { ScoreDirection } from "@prisma/client";
import { rankEntries } from "@/lib/score";

export type RankingEntry = { playerId: string; name: string; score: number | null };

export function scoreRanking(entries: readonly RankingEntry[], direction: ScoreDirection) {
  if (direction === "COOP") return [];
  const scored = entries.filter(e => e.name.trim() !== "" && e.score !== null && Number.isFinite(e.score));
  const sorted = rankEntries(scored, direction);
  let rank = 0;
  let previous: number | null = null;
  return sorted.map((e, i) => {
    if (i === 0 || e.score !== previous) rank = i + 1;
    previous = e.score;
    return { ...e, rank };
  });
}
