// Formatage de date en français pour les soirées.

export function formatNightDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Convertit une Date en chaîne `YYYY-MM-DDTHH:mm` pour un input
 * `datetime-local` (toujours interprété dans la TZ du navigateur).
 */
export function dateToLocalInput(date: Date): string {
  const tzOffset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
}
