// Le tour de jeu d'une partie en cours — logique pure.
//
// « C'est à Alice · manche 3 » : l'ordre est celui des joueurs saisis,
// en commençant par celui qu'on a choisi. Quand le tour revient au premier
// joueur, une nouvelle manche commence. Rien n'est enregistré avec la
// partie : c'est une aide à la table, gardée avec le brouillon.

export type Turn = {
  /** Le joueur dont c'est le tour (index dans la liste des joueurs nommés). */
  index: number;
  /** Celui qui a commencé : quand le tour lui revient, la manche change. */
  first: number;
  /** La manche en cours, à partir de 1. */
  round: number;
};

export function startTurn(first: number): Turn {
  return { index: first, first, round: 1 };
}

/** Joueur suivant ; nouvelle manche quand le tour revient au premier. */
export function nextTurn(turn: Turn, players: number): Turn {
  if (players <= 0) return turn;
  const index = (turn.index + 1) % players;
  return { ...turn, index, round: index === turn.first % players ? turn.round + 1 : turn.round };
}

/** Le tour gardé dans un brouillon, ramené dans les bornes (joueurs retirés depuis). */
export function clampTurn(turn: Turn | null | undefined, players: number): Turn | null {
  if (!turn || players <= 0) return null;
  return {
    index: Math.min(Math.max(turn.index, 0), players - 1),
    first: Math.min(Math.max(turn.first, 0), players - 1),
    round: Math.max(1, Math.floor(turn.round)),
  };
}

/** « commencée il y a 42 min », « il y a 1 h 05 » ; null avant une minute. */
export function elapsedLabel(startedAtIso: string | null | undefined, nowMs: number): string | null {
  if (!startedAtIso) return null;
  const start = Date.parse(startedAtIso);
  if (Number.isNaN(start)) return null;
  const minutes = Math.floor((nowMs - start) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return `il y a ${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `il y a ${h} h ${String(minutes % 60).padStart(2, "0")}`;
}
