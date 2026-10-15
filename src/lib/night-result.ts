// Ce qu'on annonce après une partie de soirée — logique pure.
//
// La recherche utilisateur avait nommé le moment de bascule d'une soirée :
// l'annonce du gagnant, à voix haute, vers 20h50. L'app le ratait de bout
// en bout. Côté invité c'était pire que raté : `winnerParticipant` et
// `playerScores` sont chargés dans son payload depuis toujours, et
// n'étaient rendus nulle part. La donnée était là, sans destinataire.
//
// Le vocabulaire diffère volontairement de src/lib/score.ts : là-bas le
// vainqueur se DÉDUIT des scores (journal des parties), ici il a été
// DÉSIGNÉ à la main par le propriétaire (soirée). Deux sources, deux
// fonctions — les fusionner obligerait à inventer un sens de victoire
// pour des soirées passées qui n'en ont jamais eu.

export type NightPlayResult = {
  gameName: string;
  wasPlayed: boolean;
  winnerName: string | null;
  scores: { name: string; score: number }[];
  /** Note de la partie sur 5, saisie par le propriétaire. */
  rating: number | null;
  playNote: string | null;
};

/**
 * La phrase du résultat, telle qu'on la dirait en rangeant les boîtes.
 *
 * Renvoie null si le jeu n'a pas été joué : une soirée où l'on a proposé
 * cinq jeux et joué deux n'a rien à dire des trois autres.
 */
export function nightResultSentence(r: NightPlayResult): string | null {
  if (!r.wasPlayed) return null;

  if (r.winnerName) {
    const hisScore = r.scores.find((s) => s.name === r.winnerName);
    return hisScore
      ? `${r.winnerName} l'emporte avec ${hisScore.score} points`
      : `${r.winnerName} l'emporte`;
  }

  // Pas de gagnant désigné. Deux cas très différents : un coopératif où
  // la question ne se pose pas, et une partie dont on n'a rien noté.
  if (r.scores.length > 0) {
    const meilleur = r.scores.reduce((a, b) => (b.score > a.score ? b : a));
    return `Meilleur score : ${meilleur.name}, ${meilleur.score} points`;
  }

  return "Vous y avez joué";
}

/**
 * Résumé d'une soirée en une ligne : ce à quoi on a joué.
 * Utilisé en tête de la section « Comment ça s'est passé ».
 */
export function playedGamesSentence(games: readonly string[]): string | null {
  if (games.length === 0) return null;
  if (games.length === 1) return `Ce soir-là, vous avez joué à ${games[0]}`;
  const last = games[games.length - 1]!;
  return `Ce soir-là, vous avez joué à ${games.slice(0, -1).join(", ")} et ${last}`;
}
