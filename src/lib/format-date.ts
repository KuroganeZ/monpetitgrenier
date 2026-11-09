// Formatage de date en français pour les soirées.

/** Première lettre en majuscule, le reste intact. */
function upperFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Heure à la française : « 20 h », « 20 h 30 ». */
function frenchTime(date: Date): string {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Paris",
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return minute === "00" ? `${hour} h` : `${hour} h ${minute}`;
}

/**
 * Date d'une soirée, prête à afficher : « Mardi 27 octobre à 20 h 30 ».
 *
 * Majuscule à la seule première lettre, posée ici : la classe CSS
 * `capitalize` mettait une majuscule à chaque mot (« Mardi 27 Octobre
 * À 20:43 »).
 */
export function formatNightDate(date: Date): string {
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    // TZ explicite : ce format est rendu par des Server Components. Sans
    // elle, la TZ du SERVEUR s'applique (Docker NAS = UTC → heure affichée
    // 1-2 h plus tôt que l'heure saisie). Produit mono-fuseau français.
    timeZone: "Europe/Paris",
  }).format(date);
  return `${upperFirst(day)} à ${frenchTime(date)}`;
}

/**
 * Date seule (sans heure), pour une partie du journal datée au jour.
 * Mono-fuseau français comme formatNightDate.
 */
export function formatPlayDate(date: Date): string {
  return upperFirst(
    new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Europe/Paris",
    }).format(date),
  );
}

/** Date complète, sans le jour de la semaine : « 3 novembre 2026 ». */
export function formatFullDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  }).format(date);
}

/** Ce qu'on dit d'une soirée dont le sondage de date est en cours. */
export const DATE_TO_CHOOSE = "Date à choisir";

/** La date d'une soirée en toutes lettres, ou « Date à choisir ». */
export function nightDateLabel(night: {
  date: Date;
  datePending: boolean;
}): string {
  return night.datePending ? DATE_TO_CHOOSE : formatNightDate(night.date);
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
 * Volontairement grossier : sur l'étagère « À tester », on veut sentir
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

/** Le talon d'un billet de soirée, ou un « ? » tant que la date n'est pas choisie. */
export function nightTicketParts(night: {
  date: Date;
  datePending: boolean;
}): ReturnType<typeof formatTicketParts> {
  return night.datePending
    ? { weekday: "Date", day: "?", month: "à choisir", time: "" }
    : formatTicketParts(night.date);
}

/**
 * Date d'une soirée en deux morceaux pour un « billet » :
 * { day: "ven. 17", time: "20 h" } ou { …, time: "20 h 30" }.
 * Mono-fuseau français, comme formatNightDate.
 */
/**
 * La date d'un billet de soirée en morceaux, pour une colonne de date
 * façon talon de billet : « sam. » / « 7 » / « nov. » / « 19 h 30 ».
 * Heure de Paris, comme le reste de l'app.
 */
export function formatTicketParts(date: Date): {
  weekday: string;
  day: string;
  month: string;
  time: string;
} {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "Europe/Paris" }).format(date);
  return {
    weekday: part({ weekday: "short" }),
    day: part({ day: "numeric" }),
    month: part({ month: "short" }),
    time: frenchTime(date),
  };
}

export function formatTicketDate(date: Date): { day: string; time: string } {
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    timeZone: "Europe/Paris",
  }).format(date);
  return { day, time: frenchTime(date) };
}
