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
  /** Date de la dernière partie (journal Play). null = jamais sorti. */
  lastPlayedAt?: Date | null;
  /** Nombre total de parties. */
  playCount?: number;
  /** Prix d'achat en centimes, si saisi. */
  priceCents?: number | null;
};

/**
 * Raison affichée sous une suggestion : POURQUOI ce jeu, maintenant.
 *   - decouverte : jamais sorti de sa boîte
 *   - dormant    : pas revu depuis longtemps (avec le délai)
 *   - amortir    : cher au regard du nombre de parties
 *   - recent     : sorti récemment (signal d'usure, pas un argument)
 *   - valeur-sure: déjà joué, ni récent ni dormant
 */
export type PickReason = {
  kind: "decouverte" | "dormant" | "amortir" | "recent" | "valeur-sure";
  label: string;
};

/** Seuil de dormance : au-delà, on considère que le jeu dort. */
const DORMANT_DAYS = 90;
/** Au-delà de ce coût par partie, le jeu mérite d'être amorti. */
const EXPENSIVE_PER_PLAY_CENTS = 1500; // 15 €

/** Nombre de jours entiers écoulés depuis `date`. */
function daysSince(date: Date, now: Date): number {
  return Math.floor((now.getTime() - date.getTime()) / 86_400_000);
}

/** Délai en mots courts : « 3 mois », « 2 ans », « 12 jours ». */
function humanDelay(days: number): string {
  if (days < 31) return `${days} jour${days > 1 ? "s" : ""}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mois`;
  const years = Math.floor(months / 12);
  return `${years} an${years > 1 ? "s" : ""}`;
}

/**
 * Raison principale de proposer ce jeu. Une seule raison, la plus
 * parlante — empiler « jamais sorti + à amortir + pas cher » noierait le
 * signal. Ordre de priorité : découverte > amortir > dormant > récent.
 *
 * `now` est injecté pour rendre la fonction testable et déterministe.
 */
export function explainPick(g: TonightGame, now: Date = new Date()): PickReason {
  if (g.neverPlayed) {
    if (g.priceCents != null && g.priceCents > 0) {
      return {
        kind: "decouverte",
        label: "Jamais sorti — et déjà payé",
      };
    }
    return { kind: "decouverte", label: "Jamais sorti de sa boîte" };
  }

  const plays = g.playCount ?? 0;
  // Coût par partie : seulement si on a le prix ET au moins une partie
  // (sinon le cas « jamais joué » ci-dessus s'applique déjà).
  if (g.priceCents != null && plays > 0) {
    const perPlay = Math.round(g.priceCents / plays);
    if (perPlay >= EXPENSIVE_PER_PLAY_CENTS) {
      const euros = (perPlay / 100).toFixed(perPlay % 100 === 0 ? 0 : 2);
      return {
        kind: "amortir",
        label: `À amortir — ${euros.replace(".", ",")} € la partie`,
      };
    }
  }

  if (g.lastPlayedAt != null) {
    const days = daysSince(g.lastPlayedAt, now);
    if (days >= DORMANT_DAYS) {
      return { kind: "dormant", label: `Pas sorti depuis ${humanDelay(days)}` };
    }
  }

  if (g.isRecentlyPlayed) {
    return { kind: "recent", label: "Sorti récemment" };
  }

  return { kind: "valeur-sure", label: "Valeur sûre" };
}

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
