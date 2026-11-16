// Calcul du jeu recommandé pour une soirée.
//
// Fonction pure, sans accès DB → testable directement. Reçoit en entrée
// uniquement ce dont elle a besoin (interface structurelle, pas Prisma).
//
// Règles métier (validées en conception) :
//
//   Compatibilité d'un jeu vs participants :
//     - "fit"     : minPlayers ≤ nbOui ≤ maxPlayers
//     - "stretch" : pas "fit", mais minPlayers ≤ nbOui + nbPeutEtre ≤ maxPlayers
//                   (cas typique : il manque des "oui", les "peut-être" couvrent)
//     - "off"     : sinon (trop peu ou trop de monde)
//
//   Score d'un jeu (du plus important au moins) :
//     - voteCount (descendant) — les votes restent le principal driver
//     - jamais joué > déjà joué (bonus découverte)
//     - PAS récemment joué > récemment joué (favoriser la variété)
//     - complexity (ascendant, simple gagne en cas d'égalité)
//     - durationMin (ascendant, court gagne en cas d'égalité)
//
//   Recommandation finale :
//     - meilleur "fit" en score
//     - sinon meilleur "stretch"
//     - sinon "aucun jeu compatible"

export type Compatibility = "fit" | "stretch" | "off";

export type GameForReco = {
  nightGameId: string;
  gameId: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  complexity: number | null;
  durationMin: number | null;
  durationMax: number | null;
  voteCount: number;
  /** Marqué wasPlayed dans une des N dernières soirées passées. */
  isRecentlyPlayed: boolean;
  /** Jamais marqué wasPlayed (toutes périodes). */
  neverPlayed: boolean;
};

export type ParticipantForReco = {
  rsvp: "YES" | "NO" | "MAYBE" | null;
};

export type GameEvaluation = GameForReco & {
  compatibility: Compatibility;
  compatibilityReason: string;
};

export type Recommendation =
  | {
      kind: "fit" | "stretch";
      chosen: GameEvaluation;
      evaluations: GameEvaluation[];
      yesCount: number;
      maybeCount: number;
    }
  | {
      kind: "none";
      reason: string;
      evaluations: GameEvaluation[];
      yesCount: number;
      maybeCount: number;
    };

function evaluateCompatibility(
  game: GameForReco,
  yesCount: number,
  maybeCount: number,
): { compatibility: Compatibility; reason: string } {
  const total = yesCount + maybeCount;
  const { minPlayers, maxPlayers } = game;

  if (yesCount >= minPlayers && yesCount <= maxPlayers) {
    return {
      compatibility: "fit",
      reason: `Idéal avec ${yesCount} confirmé${yesCount > 1 ? "s" : ""}`,
    };
  }

  if (
    yesCount < minPlayers &&
    total >= minPlayers &&
    total <= maxPlayers
  ) {
    const need = minPlayers - yesCount;
    return {
      compatibility: "stretch",
      reason: `Manque ${need} "oui" (couvert si ${need} "peut-être" vienne${need > 1 ? "nt" : ""})`,
    };
  }

  if (yesCount > maxPlayers) {
    return {
      compatibility: "off",
      reason: `Trop de monde (${yesCount} confirmés, max ${maxPlayers})`,
    };
  }
  if (total < minPlayers) {
    return {
      compatibility: "off",
      reason: `Pas assez (${total} dispos au total, min ${minPlayers})`,
    };
  }
  return {
    compatibility: "off",
    reason: `Trop si tout le monde vient (${total} dispos, max ${maxPlayers})`,
  };
}

/**
 * Pourquoi ce jeu ne se jouera pas avec les réponses reçues, ou null s'il
 * peut se jouer (ou si personne n'a encore répondu). Montré sur chaque jeu
 * proposé, pour qu'on ne vote pas pour un jeu à 4 quand on sera 6.
 */
export function playerCountWarning(
  game: Pick<GameForReco, "minPlayers" | "maxPlayers">,
  yesCount: number,
  maybeCount: number,
): string | null {
  if (yesCount + maybeCount === 0) return null;
  const { compatibility, reason } = evaluateCompatibility(
    game as GameForReco,
    yesCount,
    maybeCount,
  );
  return compatibility === "off" ? reason : null;
}

/**
 * L'alerte « le jeu en tête des votes ne se jouera pas » : quand tous les
 * jeux les plus votés sont incompatibles avec le nombre de présents.
 * Mieux vaut le savoir avant la soirée qu'à table. null sinon.
 */
export function voteLeaderWarning(reco: Recommendation): string | null {
  const top = Math.max(0, ...reco.evaluations.map((e) => e.voteCount));
  if (top === 0 || reco.yesCount + reco.maybeCount === 0) return null;
  const leaders = reco.evaluations.filter((e) => e.voteCount === top);
  if (leaders.some((e) => e.compatibility !== "off")) return null;
  const leader = leaders[0];
  const votes = `${top} vote${top > 1 ? "s" : ""}`;
  return `« ${leader.name} » est en tête des votes (${votes}), mais ne se jouera pas : ${leader.compatibilityReason.toLowerCase()}.`;
}

/** Tri par score (exporté : réutilisé par le sélecteur « Ce soir ? »). */
export function compareByScore(a: GameEvaluation, b: GameEvaluation): number {
  // Primaire : nombre de votes (descendant).
  if (a.voteCount !== b.voteCount) return b.voteCount - a.voteCount;

  // Secondaire : bonus découverte (jamais joué > déjà joué).
  if (a.neverPlayed !== b.neverPlayed) return a.neverPlayed ? -1 : 1;

  // Tertiaire : éviter les répétitions (pas récemment joué > récemment).
  if (a.isRecentlyPlayed !== b.isRecentlyPlayed) {
    return a.isRecentlyPlayed ? 1 : -1;
  }

  // Quaternaire : complexité (simple gagne).
  const aC = a.complexity ?? 5;
  const bC = b.complexity ?? 5;
  if (aC !== bC) return aC - bC;

  // Quinaire : durée (court gagne).
  const aD = a.durationMin ?? a.durationMax ?? Number.MAX_SAFE_INTEGER;
  const bD = b.durationMin ?? b.durationMax ?? Number.MAX_SAFE_INTEGER;
  return aD - bD;
}

export function computeRecommendation(input: {
  games: GameForReco[];
  participants: ParticipantForReco[];
}): Recommendation {
  const yesCount = input.participants.filter((p) => p.rsvp === "YES").length;
  const maybeCount = input.participants.filter(
    (p) => p.rsvp === "MAYBE",
  ).length;

  const evaluations: GameEvaluation[] = input.games.map((g) => {
    const { compatibility, reason } = evaluateCompatibility(
      g,
      yesCount,
      maybeCount,
    );
    return { ...g, compatibility, compatibilityReason: reason };
  });

  if (evaluations.length === 0) {
    return {
      kind: "none",
      reason: "Aucun jeu n'est proposé pour le moment.",
      evaluations,
      yesCount,
      maybeCount,
    };
  }

  if (yesCount === 0 && maybeCount === 0) {
    return {
      kind: "none",
      reason: "Aucun participant n'a encore répondu.",
      evaluations,
      yesCount,
      maybeCount,
    };
  }

  const fits = evaluations
    .filter((e) => e.compatibility === "fit")
    .sort(compareByScore);
  if (fits.length > 0) {
    return {
      kind: "fit",
      chosen: fits[0],
      evaluations,
      yesCount,
      maybeCount,
    };
  }

  const stretches = evaluations
    .filter((e) => e.compatibility === "stretch")
    .sort(compareByScore);
  if (stretches.length > 0) {
    return {
      kind: "stretch",
      chosen: stretches[0],
      evaluations,
      yesCount,
      maybeCount,
    };
  }

  return {
    kind: "none",
    reason: `Avec ${yesCount} oui et ${maybeCount} peut-être, aucun des jeux proposés n'est compatible.`,
    evaluations,
    yesCount,
    maybeCount,
  };
}
