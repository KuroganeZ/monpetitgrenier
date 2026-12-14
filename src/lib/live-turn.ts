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

export type Clock = { accumulated: number; since: number | null };

export function resumeClock(saved: Clock | undefined, startedAt: string | undefined, now: number): Clock {
  if (saved && Number.isSafeInteger(saved.accumulated) && saved.accumulated >= 0 &&
    (saved.since === null || (Number.isSafeInteger(saved.since) && saved.since > 0))) return saved;
  const start = Date.parse(startedAt ?? "");
  return { accumulated: 0, since: Number.isFinite(start) ? start : now };
}

export function elapsedMs(clock: Clock, now: number) {
  return clock.accumulated + (clock.since === null ? 0 : Math.max(0, now - clock.since));
}

export function toggleClock(clock: Clock, now: number): Clock {
  return clock.since === null ? { ...clock, since: now } : { accumulated: elapsedMs(clock, now), since: null };
}

export function timeLabel(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(v => String(v).padStart(2, "0")).join(":");
}

export function previousTurn(turn: Turn, players: number) {
  if (players < 1 || (turn.index === turn.first && turn.round === 1)) return turn;
  return { ...turn, index: (turn.index + players - 1) % players,
    round: turn.index === turn.first ? turn.round - 1 : turn.round };
}
