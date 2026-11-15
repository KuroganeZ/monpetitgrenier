// Invités de soirée et carnet d'amis — logique pure.
//
// Un invité (Participant) existe le temps d'une soirée ; un ami (Player)
// traverse les soirées et les parties notées à la maison. Chaque invité est
// rattaché à la fiche du carnet qui porte son prénom (cf. server/
// night-people.ts) : « Mes amis » et les classements comptent alors les
// mêmes choses.

/**
 * Le prénom sous lequel rattacher un invité au carnet. Deux invités de la
 * même soirée avec le même prénom sont suffixés à l'inscription
 * (« Alex (2) ») : c'est presque toujours la même personne revenue d'un
 * autre téléphone, on retire le suffixe.
 */
export function carnetName(participantName: string): string {
  return participantName.replace(/\s*\(\d+\)\s*$/, "").trim();
}

/**
 * Les lignes du journal (PlayScore) d'une partie jouée en soirée : un ami
 * par joueur (sans doublon), sa victoire, son score s'il a été saisi.
 */
export function playScoreRows(input: {
  players: { participantId: string; playerId: string }[];
  winnerParticipantId: string | null;
  scores: { participantId: string; score: number }[];
}): { playerId: string; won: boolean; score: number | null }[] {
  const byPlayer = new Map<string, { won: boolean; score: number | null }>();
  for (const p of input.players) {
    const prev = byPlayer.get(p.playerId);
    const won = p.participantId === input.winnerParticipantId;
    const score = input.scores.find((s) => s.participantId === p.participantId)?.score ?? null;
    byPlayer.set(p.playerId, {
      won: (prev?.won ?? false) || won,
      score: prev?.score ?? score,
    });
  }
  return [...byPlayer].map(([playerId, v]) => ({ playerId, ...v }));
}
