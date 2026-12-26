// Note personnelle sur 10 : nombre nullable par pas de 0,5.
// Les notes historiques 1..10 sont conservées exactement ; aucune nouvelle
// multiplication. Les demi-points sont exacts en double précision.
// NightGame.rating et la note BGG restent indépendantes.

/** Bornes et pas de la note personnelle. */
export const RATING_MIN = 1;
export const RATING_MAX = 10;
export const RATING_STEP = 0.5;
export const RATING_VALUES = Array.from(
  { length: (RATING_MAX - RATING_MIN) / RATING_STEP + 1 },
  (_, index) => RATING_MIN + index * RATING_STEP,
);

/** 10/10 : le coup de cœur (cœur sur la boîte, « Ce soir ? »). */
export const FAVORITE_RATING = RATING_MAX;

export function isValidRating(value: number): boolean {
  return Number.isFinite(value) &&
    value >= RATING_MIN && value <= RATING_MAX &&
    Number.isInteger(value / RATING_STEP);
}

/** Virgule française ou point décimal ; refuse les valeurs hors pas sans arrondir. */
export function parseRating(value: string): number | null {
  const clean = value.trim();
  if (!/^(?:[1-9]|10)(?:[.,][05]0*)?$/.test(clean)) return null;
  const rating = Number(clean.replace(",", "."));
  return isValidRating(rating) ? rating : null;
}

/** Conversion réservée aux exports de l'ancien format sur 5 (sans arrondi). */
export function ratingToStars(rating: number): number {
  return rating / 2;
}

export function formatRatingValue(rating: number): string {
  return String(rating).replace(".", ",");
}

/** Affichage de la note personnelle à la française, sans conversion. */
export function formatRating(rating: number): string {
  return `${formatRatingValue(rating)}/${RATING_MAX}`;
}

/** Palier historique de la collection, avec des intervalles affichés sur 10. */
export function ratingTier(rating: number): number {
  return Math.max(1, Math.floor(rating / 2));
}

export function isFavorite(rating: number | null | undefined): boolean {
  return rating === FAVORITE_RATING;
}
