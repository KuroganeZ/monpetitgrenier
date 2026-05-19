// Formatage des champs d'un jeu (nombre de joueurs, durée).

export function formatPlayers(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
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

/** Convertit des minutes en "Xh" / "Xh30" / "XX min". */
export function formatMinutesAsDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const remainder = Math.round(minutes % 60);
  if (remainder === 0) return `${h}h`;
  return `${h}h${remainder.toString().padStart(2, "0")}`;
}
