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

const DAY_MS = 86_400_000;

/**
 * Temps écoulé, en étiquette courte posée sur une couverture :
 * « 5 j », « 3 sem. », « 8 mois », « 2 ans ».
 *
 * Volontairement grossier : sur l'étagère « À ressortir », on veut sentir
 * qu'un jeu dort depuis longtemps, pas lire une date.
 */
export function formatSinceShort(date: Date, now: Date = new Date()): string {
  const days = Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY_MS));
  if (days < 1) return "aujourd'hui";
  if (days < 14) return `${days} j`;
  if (days < 60) return `${Math.floor(days / 7)} sem.`;
  if (days < 365) return `${Math.floor(days / 30)} mois`;
  const years = Math.floor(days / 365);
  return `${years} an${years > 1 ? "s" : ""}`;
}

/**
 * Date d'une soirée en deux morceaux pour un « billet » :
 * { day: "ven. 17", time: "20 h" } ou { …, time: "20 h 30" }.
 * Mono-fuseau français, comme formatNightDate.
 */
export function formatTicketDate(date: Date): { day: string; time: string } {
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    timeZone: "Europe/Paris",
  }).format(date);
  const parts = new Intl.DateTimeFormat("fr-FR", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Paris",
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return {
    day,
    time: minute === "00" ? `${Number(hour)} h` : `${Number(hour)} h ${minute}`,
  };
}
