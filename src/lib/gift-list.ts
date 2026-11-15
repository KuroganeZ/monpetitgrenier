// Liste de cadeaux (/cadeaux/[code]) : ce que chacun voit d'une
// réservation, et l'ordre de la liste. Logique pure, testée dans
// gift-list.test.ts ; l'accès à la base est dans server/gift-list.ts.
//
// La règle d'or : le propriétaire ne voit JAMAIS quels jeux sont
// réservés. Même quand il ouvre son propre lien, connecté, l'état est
// « masqué ». Il n'a droit qu'à un compteur (ownerGiftSummary).

/** Combien de jeux un même navigateur peut réserver en même temps.
 *  Assez pour gâter quelqu'un, pas assez pour bloquer toute la liste. */
export const MAX_GIFTS_PER_BROWSER = 5;

export type GiftState =
  /** Le propriétaire regarde : rien à voir, c'est une surprise. */
  | { kind: "hidden" }
  /** Personne ne l'a réservé. */
  | { kind: "free" }
  /** Réservé depuis ce navigateur : on peut annuler. */
  | { kind: "mine"; name: string }
  /** Réservé par quelqu'un d'autre. Sans le prénom : inutile aux autres. */
  | { kind: "taken" };

type Reservation = { cookieId: string; name: string } | null;

/** L'état d'un jeu de la liste, pour celui qui regarde. */
export function giftState(
  reservation: Reservation,
  myCookieId: string | null,
  ownerViewing: boolean,
): GiftState {
  if (ownerViewing) return { kind: "hidden" };
  if (!reservation) return { kind: "free" };
  if (myCookieId && reservation.cookieId === myCookieId) {
    return { kind: "mine", name: reservation.name };
  }
  return { kind: "taken" };
}

const ORDER: Record<GiftState["kind"], number> = {
  mine: 0,
  free: 1,
  hidden: 1,
  taken: 2,
};

/**
 * Mes réservations en tête (pour les retrouver), puis les jeux libres,
 * puis ceux déjà pris. À l'intérieur, l'ordre reçu est gardé (celui de la
 * liste d'envies : priorité, puis récence). Renvoie une copie.
 */
export function orderGifts<T extends { state: GiftState }>(gifts: T[]): T[] {
  return gifts
    .map((g, i) => ({ g, i }))
    .sort((a, b) => ORDER[a.g.state.kind] - ORDER[b.g.state.kind] || a.i - b.i)
    .map(({ g }) => g);
}

/** Le compteur neutre du propriétaire : combien, jamais lesquels. */
export function ownerGiftSummary(reserved: number, total: number): string {
  if (total === 0) return "Ta liste d'envies est vide : ajoutes-y des jeux.";
  if (reserved === 0) return "Aucun jeu réservé pour l'instant.";
  const jeux = reserved > 1 ? "jeux réservés" : "jeu réservé";
  return `${reserved} ${jeux} sur ${total}, sans te dire lesquels.`;
}

/** La fiche BoardGameGeek d'un jeu importé. */
export function bggGameUrl(bggId: number): string {
  return `https://boardgamegeek.com/boardgame/${bggId}`;
}
