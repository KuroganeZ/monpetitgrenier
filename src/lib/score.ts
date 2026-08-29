// Qui a gagné — logique pure.
//
// Jusqu'ici l'app demandait le gagnant ET les points, séparément. Le
// commentaire du dialogue de soirée expliquait pourquoi : au golf, le plus
// petit score gagne, donc on ne peut pas déduire. La raison est juste, la
// solution était trop chère — on payait un sélecteur à chaque partie pour
// une règle qui appartient au JEU et ne change jamais.
//
// D'où `Game.scoreDirection`, réglé une fois, et cette fonction qui en
// tire le vainqueur. Le résultat reste STOCKÉ sur PlayScore.won : si tu
// corriges le sens de victoire d'un jeu deux ans plus tard, les parties
// déjà jouées gardent leur vainqueur d'époque.

import type { ScoreDirection } from "@prisma/client";

export type ScoreEntry = {
  /** Identifiant du joueur — on renvoie ceux qui gagnent. */
  playerId: string;
  /** null = a participé sans score chiffré. */
  score: number | null;
};

/**
 * Les vainqueurs d'une partie.
 *
 * Renvoie un tableau, jamais une seule valeur : une égalité est un
 * résultat normal, pas un cas d'erreur, et la trancher au hasard serait
 * mentir sur la soirée.
 *
 * - HIGHEST / LOWEST : le meilleur score parmi ceux qui en ont un.
 *   Les joueurs sans score ne peuvent pas gagner — ils ont participé.
 * - COOP : personne, sauf si `coopWon` dit que la table a battu le jeu,
 *   auquel cas tout le monde gagne. Un coopératif perdu n'a pas de
 *   vainqueur, et c'est bien le sujet.
 */
export function deriveWinners(
  entries: readonly ScoreEntry[],
  direction: ScoreDirection,
  coopWon = false,
): string[] {
  if (direction === "COOP") {
    return coopWon ? entries.map((e) => e.playerId) : [];
  }

  const scored = entries.filter(
    (e): e is ScoreEntry & { score: number } => e.score != null,
  );
  if (scored.length === 0) return [];

  const best =
    direction === "LOWEST"
      ? Math.min(...scored.map((e) => e.score))
      : Math.max(...scored.map((e) => e.score));

  return scored.filter((e) => e.score === best).map((e) => e.playerId);
}

/**
 * Classement d'affichage : les meilleurs d'abord, les sans-score à la fin.
 * Ne modifie jamais le tableau reçu.
 */
export function rankEntries<T extends ScoreEntry>(
  entries: readonly T[],
  direction: ScoreDirection,
): T[] {
  if (direction === "COOP") return [...entries];

  return [...entries].sort((a, b) => {
    // Sans score : toujours en bas, quel que soit le sens de victoire.
    if (a.score == null && b.score == null) return 0;
    if (a.score == null) return 1;
    if (b.score == null) return -1;
    return direction === "LOWEST" ? a.score - b.score : b.score - a.score;
  });
}

/** Libellés du sélecteur. Le ton d'une soirée, pas d'un manuel. */
export const SCORE_DIRECTION_LABELS: Record<ScoreDirection, string> = {
  HIGHEST: "Le plus de points gagne",
  LOWEST: "Le moins de points gagne",
  COOP: "Coopératif",
};

/** Version courte, pour une ligne de récapitulatif. */
export const SCORE_DIRECTION_SHORT: Record<ScoreDirection, string> = {
  HIGHEST: "au plus haut",
  LOWEST: "au plus bas",
  COOP: "coopératif",
};

/**
 * Phrase du résultat, telle qu'on la dirait à voix haute à la table.
 *
 * C'est le « moment de bascule » repéré par la recherche utilisateur :
 * l'annonce du gagnant. L'app ne la produisait nulle part.
 */
export function resultSentence(
  winners: readonly string[],
  namesById: ReadonlyMap<string, string>,
  topScore: number | null,
  direction: ScoreDirection,
): string {
  if (direction === "COOP") {
    return winners.length > 0
      ? "Vous avez battu le jeu, tous ensemble"
      : "Le jeu a gagné cette fois";
  }

  const names = winners
    .map((id) => namesById.get(id))
    .filter((n): n is string => Boolean(n));

  if (names.length === 0) return "Partie enregistrée";

  const points = topScore != null ? ` avec ${topScore} points` : "";

  if (names.length === 1) return `${names[0]} l'emporte${points}`;
  if (names.length === 2) {
    return `${names[0]} et ${names[1]} finissent à égalité${points}`;
  }
  const last = names[names.length - 1]!;
  return `${names.slice(0, -1).join(", ")} et ${last} finissent à égalité${points}`;
}
