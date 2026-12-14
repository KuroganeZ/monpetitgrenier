type Candidate = {
  id: string;
  game: { name: string; minPlayers: number; maxPlayers: number };
  votes: readonly unknown[];
};

// Le plan B doit accueillir le groupe actuel et, si possible, tous les
// indécis. Aucun vote ni choix enregistré n'est modifié par ce calcul.
export function assessChoice(
  options: Candidate[], choiceId: string | null, yes: number, maybe: number,
) {
  const choice = options.find(o => o.id === choiceId);
  if (!choice || yes + maybe === 0) return null;
  const { minPlayers, maxPlayers } = choice.game;
  const total = yes + maybe;
  const message = yes > maxPlayers
    ? `Maximum ${maxPlayers} joueurs pour ${yes} confirmations.`
    : yes < minPlayers
      ? `Il manque ${minPlayers - yes} confirmation${minPlayers - yes > 1 ? "s" : ""} pour jouer.`
      : total > maxPlayers ? `À ${total}, vous dépasserez la limite de ${maxPlayers} joueurs.` : null;
  if (!message) return null;
  const target = yes >= minPlayers && yes <= maxPlayers ? total : yes;
  const alternative = options
    .filter(o => o.id !== choiceId && o.game.minPlayers <= yes && o.game.maxPlayers >= target)
    .sort((a, b) => Number(b.game.maxPlayers >= total) - Number(a.game.maxPlayers >= total)
      || b.votes.length - a.votes.length)[0];
  return { message, alternative: alternative?.game.name ?? null };
}
