// Sélecteur « Ce soir ? » — filtre + classe la collection selon un contexte
// immédiat (nb de joueurs, temps dispo, humeur, envie), hors de toute soirée.
//
// Fonction pure, sans DB (même philosophie que recommendation.ts). Le
// classement réutilise compareByScore : nouveauté > variété > simple > court.

import {
  compareByScore,
  type GameEvaluation,
} from "@/lib/recommendation";

export type Mood = "leger" | "moyen" | "expert" | "tous";
export type Envie = "nouveaute" | "sur" | "tous";

export type TonightQuery = {
  /** Nombre de joueurs autour de la table. */
  players: number;
  /** Temps dispo en minutes (null = peu importe). */
  maxMinutes: number | null;
  mood: Mood;
  envie: Envie;
};

export type TonightGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  complexity: number | null;
  durationMin: number | null;
  durationMax: number | null;
  /** Jamais marqué joué (toutes soirées confondues). */
  neverPlayed: boolean;
  /** Joué dans une des dernières soirées. */
  isRecentlyPlayed: boolean;
};

// Bandes de complexité (échelle BGG 1–5). Chevauchement volontaire aux
// bornes : un 2.0 est acceptable en léger comme en moyen. Complexité
// inconnue (null) : on n'exclut jamais faute d'info.
function moodMatch(complexity: number | null, mood: Mood): boolean {
  if (mood === "tous" || complexity == null) return true;
  if (mood === "leger") return complexity <= 2;
  if (mood === "moyen") return complexity >= 2 && complexity <= 3;
  return complexity >= 3;
}

function durationMatch(g: TonightGame, maxMinutes: number | null): boolean {
  if (maxMinutes == null) return true;
  const d = g.durationMax ?? g.durationMin;
  return d == null || d <= maxMinutes; // durée inconnue : on n'exclut pas
}

/**
 * Jeux jouables ce soir, du meilleur au moins bon.
 *
 * 1. Filtres durs : nb de joueurs dans [min,max], durée ≤ temps, humeur.
 * 2. Envie = préférence (partition stable), pas un filtre : « valeur sûre »
 *    remonte les jeux déjà joués, « nouveauté » les jamais sortis — sans
 *    jamais vider les résultats.
 * 3. À préférence égale : compareByScore (nouveauté, variété, simple, court).
 */
export function pickTonight(
  games: TonightGame[],
  q: TonightQuery,
): TonightGame[] {
  const playable = games.filter(
    (g) =>
      g.minPlayers <= q.players &&
      q.players <= g.maxPlayers &&
      durationMatch(g, q.maxMinutes) &&
      moodMatch(g.complexity, q.mood),
  );

  const preferred = (g: TonightGame) =>
    q.envie === "nouveaute"
      ? g.neverPlayed
      : q.envie === "sur"
        ? !g.neverPlayed
        : true;

  const toEvaluation = (g: TonightGame): GameEvaluation => ({
    ...g,
    nightGameId: g.id,
    gameId: g.id,
    voteCount: 0,
    compatibility: "fit",
    compatibilityReason: "",
  });

  return playable.sort((a, b) => {
    const pa = preferred(a);
    const pb = preferred(b);
    if (pa !== pb) return pa ? -1 : 1;
    return compareByScore(toEvaluation(a), toEvaluation(b));
  });
}
