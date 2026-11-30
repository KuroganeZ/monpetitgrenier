// Limites de saisie, sans Zod : les écrans du navigateur qui en ont besoin
// (« Ce soir ? », vidéos des règles) les lisent ici sans embarquer Zod.
// Les fichiers de schémas (game.ts, game-video.ts) les réexportent.

/**
 * Nombre de joueurs maximum saisissable. Large exprès : certains jeux
 * d'ambiance annoncent 30, 50 joueurs ou plus sur BGG.
 */
export const MAX_PLAYERS = 99;

/** Vidéos des règles par jeu. */
export const MAX_VIDEOS_PER_GAME = 6;
