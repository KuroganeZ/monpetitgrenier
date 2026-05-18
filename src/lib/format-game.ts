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
