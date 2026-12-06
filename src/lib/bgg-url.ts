// L'adresse de la fiche BoardGameGeek d'un jeu.

/** L'adresse de la fiche BoardGameGeek d'un jeu. */
export function bggGameUrl(bggId: number): string {
  return `https://boardgamegeek.com/boardgame/${bggId}`;
}
