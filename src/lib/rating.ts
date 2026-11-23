// Note perso en demi-étoiles.
//
// Stockée de 1 à 10 dans PersonalGameNote.rating (entier, pas de
// flottant) et affichée de 0,5 à 5 étoiles : 9 = « 4,5 ». La note de
// partie des soirées (NightGame.rating) reste, elle, en étoiles entières.

/** Note maximale stockée : 5 étoiles. */
export const RATING_MAX = 10;

/** 5 étoiles pleines : le coup de cœur (cœur sur la boîte, « Ce soir ? »). */
export const FAVORITE_RATING = RATING_MAX;

/** 9 → 4.5 étoiles. */
export function ratingToStars(rating: number): number {
  return rating / 2;
}

/** 9 → « 4,5 », 8 → « 4 ». */
export function formatStars(rating: number): string {
  return ratingToStars(rating).toLocaleString("fr-FR");
}

/**
 * Le palier de la tier list (1 à 5) : les demi-étoiles rejoignent le
 * palier du dessous (4,5 → 4), et 0,5 compte comme 1.
 */
export function ratingTier(rating: number): number {
  return Math.max(1, Math.floor(rating / 2));
}

export function isFavorite(rating: number | null | undefined): boolean {
  return rating === FAVORITE_RATING;
}
