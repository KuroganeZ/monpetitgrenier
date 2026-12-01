// Le score d'une partie en cours — logique pure.
//
// Chaque point marqué est une ligne d'un journal : à qui, combien, à
// quelle manche. Le total de chacun reste porté par sa ligne (le
// brouillon d'avant le journal se reprend tel quel) ; le journal en est
// l'histoire. C'est lui qui permet :
//   - d'annuler le dernier coup ;
//   - la vue « par manche » (un tableau joueurs × manches) ;
//   - la petite courbe de l'avance de chacun.
// Une saisie directe (taper son total, la feuille du guide, une case de
// manche) s'inscrit aussi au journal, comme un écart.

/** Un coup : `delta` points pour la ligne `key`, à la manche `round`. */
export type ScoreEvent = { key: string; delta: number; round: number };

/** Comment on compte pendant la partie. */
export type ScoreMode = "compteur" | "manches" | "decompte";

/** Au-delà, les plus anciens coups sont oubliés (le brouillon reste léger). */
export const MAX_EVENTS = 400;

/** Les pas proposés au compteur. */
export const STEP_CHOICES = [1, 2, 5, 10, 50] as const;
export type Step = (typeof STEP_CHOICES)[number];

export function isStep(value: unknown): value is Step {
  return STEP_CHOICES.includes(value as Step);
}

/** Le mode de départ : la feuille du guide quand il y en a une, sinon le compteur. */
export function defaultMode(hasSheet: boolean): ScoreMode {
  return hasSheet ? "decompte" : "compteur";
}

/** Ajoute un coup au journal (rien pour un écart nul). */
export function logEvent(events: ScoreEvent[], event: ScoreEvent): ScoreEvent[] {
  if (event.delta === 0 || !Number.isFinite(event.delta)) return events;
  return [...events, event].slice(-MAX_EVENTS);
}

/** Le dernier coup retiré du journal, et l'écart à défaire sur sa ligne. */
export function undoLast(events: ScoreEvent[]): { events: ScoreEvent[]; undone: ScoreEvent | null } {
  if (events.length === 0) return { events, undone: null };
  return { events: events.slice(0, -1), undone: events[events.length - 1] };
}

/** Le nombre de manches à montrer : celles du journal, et la manche en cours. */
export function roundCount(events: ScoreEvent[], currentRound: number): number {
  return events.reduce((max, e) => Math.max(max, e.round), Math.max(1, currentRound));
}

/**
 * Le tableau des manches : pour chaque ligne, les points de chaque manche
 * (null : rien de marqué cette manche-là).
 */
export function roundCells(
  events: ScoreEvent[],
  keys: string[],
  rounds: number,
): Record<string, (number | null)[]> {
  const cells: Record<string, (number | null)[]> = Object.fromEntries(
    keys.map((k) => [k, Array.from({ length: rounds }, () => null)]),
  );
  for (const e of events) {
    const row = cells[e.key];
    if (!row || e.round < 1 || e.round > rounds) continue;
    row[e.round - 1] = (row[e.round - 1] ?? 0) + e.delta;
  }
  return cells;
}

/** L'écart qui amène une valeur affichée (case, total) à la valeur saisie. */
export function deltaTo(current: number | null, typed: number): number {
  return typed - (current ?? 0);
}

/**
 * Le score de chacun après chaque coup, en partant de son total d'avant
 * le journal (`totals` moins ce que le journal a ajouté). Pour la courbe.
 */
export function scoreSeries(
  events: ScoreEvent[],
  totals: Record<string, number>,
): Record<string, number[]> {
  const running: Record<string, number> = {};
  for (const [k, total] of Object.entries(totals)) {
    running[k] = total - events.filter((e) => e.key === k).reduce((s, e) => s + e.delta, 0);
  }
  const series: Record<string, number[]> = Object.fromEntries(
    Object.entries(running).map(([k, v]) => [k, [v]]),
  );
  for (const e of events) {
    if (!(e.key in running)) continue;
    running[e.key] += e.delta;
    for (const k of Object.keys(series)) series[k].push(running[k]);
  }
  return series;
}

/**
 * Le meneur seul en tête, ou null (égalité, coopératif, rien de marqué).
 * `lowest` : le moins de points gagne.
 */
export function soleLeader(totals: { key: string; score: number }[], lowest: boolean): string | null {
  if (totals.length < 2) return null;
  const sorted = [...totals].sort((a, b) => (lowest ? a.score - b.score : b.score - a.score));
  if (sorted[0].score === sorted[1].score) return null;
  return sorted[0].key;
}

/** La meilleure marque bat-elle le record ? (null : pas de record connu.) */
export function beatsRecord(best: number | null, record: number | null, lowest: boolean): boolean {
  if (best == null || record == null) return false;
  return lowest ? best < record : best > record;
}

/** « +5 », « −3 » : le signe moins typographique, lisible de loin. */
export function signed(delta: number): string {
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}
