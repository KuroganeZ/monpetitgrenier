export type SharedPlay = {
  id: string;
  playedAt: Date;
  gameId: string;
  name: string;
  outside: boolean;
  scores: { playerId: string; won: boolean; score: number | null }[];
};

export function tablemates(plays: SharedPlay[], id: string) {
  const counts = new Map<string, number>();
  for (const play of plays) {
    for (const s of play.scores) {
      if (s.playerId !== id) counts.set(s.playerId, (counts.get(s.playerId) ?? 0) + 1);
    }
  }
  return counts;
}

// Le sens de victoire peut changer après la partie. Les résultats enregistrés
// restent la référence, même pour un score bas ou une victoire collective.
export function comparePlayers(plays: SharedPlay[], left: string, right: string) {
  const totals = { left: 0, right: 0, both: 0, other: 0, unknown: 0 };
  const shared = plays.flatMap(play => {
    const a = play.scores.find(s => s.playerId === left);
    const b = play.scores.find(s => s.playerId === right);
    if (!a || !b || left === right) return [];
    const result: keyof typeof totals = a.won && b.won ? "both" : a.won ? "left" : b.won ? "right"
      : play.scores.some(s => s.won) ? "other" : "unknown";
    totals[result]++;
    return [{ ...play, result, a: a.score, b: b.score }];
  });
  return { shared, totals };
}

export function nameKey(value: string) {
  return value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
