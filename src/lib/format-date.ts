// Formatage de date en français pour les soirées.

export function formatNightDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    // TZ explicite : ce format est rendu par des Server Components. Sans
    // elle, la TZ du SERVEUR s'applique (Docker NAS = UTC → heure affichée
    // 1-2 h plus tôt que l'heure saisie). Produit mono-fuseau français.
    timeZone: "Europe/Paris",
  }).format(date);
}

/**
 * Date seule (sans heure), pour une partie du journal datée au jour.
 * Mono-fuseau français comme formatNightDate.
 */
export function formatPlayDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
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

/**
 * Formate un timestamp en durée relative courte ("il y a 5 min",
 * "il y a 2 h", "il y a 3 j", "il y a 2 mois").
 *
 * Utilisé pour l'indicateur "vu il y a X" sur les participants côté
 * owner — pas besoin de précision seconde, juste un signal d'activité.
 *
 * Retourne null si la date est null (pour faciliter l'usage en JSX).
 */
export function formatRelativeTime(date: Date | null): string | null {
  if (!date) return null;
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return "à l'instant"; // sécurité : date future
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return "à l'instant";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `il y a ${days} j`;
  const months = Math.floor(days / 30);
  if (months < 12) return `il y a ${months} mois`;
  const years = Math.floor(months / 12);
  return `il y a ${years} an${years > 1 ? "s" : ""}`;
}
