// Formatage des champs d'un jeu (nombre de joueurs, durée).

export function formatPlayers(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

/**
 * Les nombres idéaux, lisibles à la suite de « Idéal à » : [3, 4] → « 3–4 »,
 * [3, 5] → « 3 ou 5 ». null s'il n'y en a pas.
 */
export function formatBestPlayers(best: number[]): string | null {
  if (best.length === 0) return null;
  const runs: [number, number][] = [];
  for (const n of best) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  const labels = runs.map(([from, to]) => formatPlayers(from, to));
  const end = labels.pop();
  return labels.length > 0 ? `${labels.join(", ")} ou ${end}` : (end ?? null);
}

export function formatPlayersLong(min: number, max: number): string {
  return min === max ? `${min} joueur` : `${min} à ${max} joueurs`;
}

export function formatDuration(
  min: number | null,
  max: number | null,
): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null && min !== max) return `${min}–${max} min`;
  return `${min ?? max} min`;
}

/**
 * Une durée en toutes lettres, pour la carte de jeu : 30 → « 30 min »,
 * 60 → « 1 h », 90 → « 1 h 30 ».
 */
function minutesInWords(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0
    ? `${hours} h`
    : `${hours} h ${rest.toString().padStart(2, "0")}`;
}

/**
 * La durée d'un jeu en toutes lettres : « 30 min », « 10 à 20 min »,
 * « 1 à 2 h », « 1 h à 1 h 30 ». null si elle n'est pas renseignée.
 * Contrairement à formatDuration (« 60–90 min »), rien à convertir de tête.
 */
export function formatDurationWords(
  min: number | null,
  max: number | null,
): string | null {
  const from = min ?? max;
  const to = max ?? min;
  if (from == null || to == null) return null;
  if (from === to) return minutesInWords(from);
  // Même unité des deux côtés : on ne l'écrit qu'une fois.
  if (to < 60) return `${from} à ${to} min`;
  if (from >= 60 && from % 60 === 0 && to % 60 === 0) {
    return `${from / 60} à ${to / 60} h`;
  }
  return `${minutesInWords(from)} à ${minutesInWords(to)}`;
}

/**
 * Le niveau d'un jeu en un mot, d'après sa complexité BGG (1 à 5). Mêmes
 * seuils que le tri « Complexité » de la ludothèque (library-groups.ts).
 */
export function formatLevel(complexity: number | null): string | null {
  if (complexity == null) return null;
  if (complexity <= 2) return "Léger";
  if (complexity <= 3) return "Familial +";
  return "Expert";
}

/**
 * Estime la durée totale d'une session si on enchaînait tous les jeux fournis.
 * Pour chaque jeu : moyenne (min, max), ou la valeur disponible si une seule.
 * Retourne null si aucun jeu n'a de durée renseignée.
 */
export function estimateTotalDuration(
  games: Array<{ durationMin: number | null; durationMax: number | null }>,
): number | null {
  let total = 0;
  let count = 0;
  for (const g of games) {
    const { durationMin: min, durationMax: max } = g;
    if (min != null && max != null) {
      total += (min + max) / 2;
      count++;
    } else if (max != null) {
      total += max;
      count++;
    } else if (min != null) {
      total += min;
      count++;
    }
  }
  return count === 0 ? null : Math.round(total);
}

/** Prix en centimes → "34,90 €" (sans décimales si montant rond). */
/** Note BGG sur 10, à une décimale et à la française : « 7,8 ». */
export function formatBggRating(rating: number): string {
  return rating.toFixed(1).replace(".", ",");
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export type CostPerPlay =
  | { kind: "none" }
  | { kind: "never-played"; price: string }
  | { kind: "value"; price: string; perPlay: string; playCount: number };

/**
 * Coût par partie d'un jeu : prix d'achat / nombre de parties.
 *
 * Trois cas, volontairement distincts côté UI :
 *   - "none"         : pas de prix saisi → rien à afficher.
 *   - "never-played" : prix connu mais 0 partie → pas de division par zéro,
 *                      on montre le prix seul (« à sortir ! »).
 *   - "value"        : le vrai ratio.
 */
export function computeCostPerPlay(
  priceCents: number | null,
  playCount: number,
): CostPerPlay {
  if (priceCents == null) return { kind: "none" };
  const price = formatPrice(priceCents);
  if (playCount <= 0) return { kind: "never-played", price };
  return {
    kind: "value",
    price,
    perPlay: formatPrice(Math.round(priceCents / playCount)),
    playCount,
  };
}

/** Convertit des minutes en "Xh" / "Xh30" / "XX min". */
export function formatMinutesAsDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const remainder = Math.round(minutes % 60);
  if (remainder === 0) return `${h}h`;
  return `${h}h${remainder.toString().padStart(2, "0")}`;
}
