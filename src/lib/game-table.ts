export type TableGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  durationMax: number | null;
  durationMin: number | null;
  setupMinutes: number | null;
  explainMinutes: number | null;
  imageUrl: string | null;
  rating: number | null;
  recent: boolean;
  unplayed: boolean;
};

export function tableTime(
  g: Pick<TableGame, "durationMin" | "durationMax" | "setupMinutes" | "explainMinutes">,
  known: boolean,
) {
  const explain = known ? 0 : g.explainMinutes;
  const minutes = (g.durationMax ?? g.durationMin ?? 0) +
    (g.setupMinutes ?? 0) + (explain ?? 0);
  const complete = g.durationMax != null && g.setupMinutes != null && explain != null;
  return { minutes, complete };
}

// Les jeux prêtés et les extensions ont déjà été retirés côté serveur.
// Un jeu proposé avec zéro vote reste distinct d'une boîte non proposée.
export function tablePicks(
  games: TableGame[], players: number, budget: number, known: boolean,
  votes?: Record<string, number>,
) {
  return games
    .filter(g => g.minPlayers <= players && players <= g.maxPlayers)
    .map(g => ({
      ...g, ...tableTime(g, known),
      votes: votes?.[g.id] ?? null,
    }))
    .filter(g => g.minutes <= budget)
    .sort((a,b) =>
      (b.votes ?? -1) - (a.votes ?? -1) ||
      Number(b.complete) - Number(a.complete) ||
      Number(b.unplayed) - Number(a.unplayed) ||
      Number(a.recent) - Number(b.recent) ||
      (b.rating ?? 0) - (a.rating ?? 0) ||
      a.minutes - b.minutes
    );
}
