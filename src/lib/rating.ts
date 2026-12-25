// Note personnelle sur 10 : entier nullable, stocké tel quel.
// La migration 20261103210000 avait déjà converti les notes sur 5 en
// entiers 1..10 (demi-étoiles). 4,5 anciennes étoiles = 9/10 aujourd'hui.
// Ne jamais multiplier une deuxième fois. NightGame.rating reste sur 5.

/** Note maximale personnelle. */
export const RATING_MAX = 10;

/** 10/10 : le coup de cœur (cœur sur la boîte, « Ce soir ? »). */
export const FAVORITE_RATING = RATING_MAX;

/** Conversion réservée aux exports de l'ancien format sur 5. */
export function ratingToStars(rating: number): number {
  return rating / 2;
}

/** Affichage de la note personnelle, sans conversion. */
export function formatRating(rating: number): string {
  return `${rating}/${RATING_MAX}`;
}

/** Palier historique de la collection, avec des intervalles affichés sur 10. */
export function ratingTier(rating: number): number {
  return Math.max(1, Math.floor(rating / 2));
}

export function isFavorite(rating: number | null | undefined): boolean {
  return rating === FAVORITE_RATING;
}
