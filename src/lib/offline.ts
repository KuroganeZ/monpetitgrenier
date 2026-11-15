// Le mode hors ligne, côté page : textes et noms partagés avec le
// service worker (public/sw.js et public/sw-rules.js).

/** Préfixe des caches de l'app (même valeur que CACHE_PREFIX dans sw-rules.js). */
export const OFFLINE_CACHE_PREFIX = "grenier-";

/** En-tête qui date une page gardée (même valeur que CACHED_AT_HEADER dans sw-rules.js). */
export const CACHED_AT_HEADER = "x-grenier-cached-at";

/**
 * Le texte du bandeau hors ligne : « Hors ligne, données du 14/11 », ou
 * « Hors ligne » quand on ne sait pas de quand date la page (elle a été
 * chargée avec réseau, puis le réseau est parti).
 */
export function offlineBannerText(cachedAtIso: string | null): string {
  if (!cachedAtIso) return "Hors ligne";
  const date = new Date(cachedAtIso);
  if (Number.isNaN(date.getTime())) return "Hors ligne";
  const day = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Paris",
  }).format(date);
  return `Hors ligne, données du ${day}`;
}
