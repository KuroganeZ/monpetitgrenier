// Le garde-fou de la wishlist — logique pure.
//
// Avant d'acheter : « tu as déjà 3 jeux de pose d'ouvriers pour 2 à 4
// joueurs ». On compare l'envie à la collection par mécanique (à défaut,
// par type de jeu), en ne gardant que les jeux qui se jouent au même
// nombre : un jeu d'enchères à 2 ne fait pas doublon avec un à 6.
//
// Une observation, pas un interdit : on dit ce qu'on possède, pas quoi
// faire. Et on se tait en dessous de 2 jeux proches.

type Tag = { id: string; name: string; category: string };

export type OverlapGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  types: Tag[];
  /** Note perso en demi-étoiles, null si non noté. */
  rating: number | null;
};

export type Overlap = {
  /** Le tag commun : « Pose d'ouvriers ». */
  tag: string;
  /** Les jeux possédés qui le portent, les mieux notés d'abord. */
  games: { id: string; name: string }[];
};

/** Nombre minimal de jeux proches pour que ça vaille d'être dit. */
const MIN_OVERLAP = 2;

function sharePlayers(a: OverlapGame, b: OverlapGame): boolean {
  return a.minPlayers <= b.maxPlayers && b.minPlayers <= a.maxPlayers;
}

/**
 * Le recoupement le plus marqué entre un jeu souhaité et la collection
 * (jeux de base possédés, fournis par l'appelant). null s'il n'y en a pas.
 */
export function findOverlap(wish: OverlapGame, owned: OverlapGame[]): Overlap | null {
  const comparable = owned.filter((g) => g.id !== wish.id && sharePlayers(wish, g));
  // Les mécaniques d'abord : c'est ce qui fait qu'un jeu « ressemble » à
  // un autre. Le type (« Jeu de cartes ») ne sert que faute de mécanique.
  for (const category of ["MECHANIC", "TYPE"]) {
    let best: { tag: Tag; games: OverlapGame[] } | null = null;
    for (const tag of wish.types.filter((t) => t.category === category)) {
      const games = comparable.filter((g) => g.types.some((t) => t.id === tag.id));
      if (
        games.length >= MIN_OVERLAP &&
        (!best ||
          games.length > best.games.length ||
          (games.length === best.games.length &&
            tag.name.localeCompare(best.tag.name, "fr") < 0))
      ) {
        best = { tag, games };
      }
    }
    if (best) {
      return {
        tag: best.tag.name,
        games: [...best.games]
          .sort(
            (a, b) =>
              (b.rating ?? -1) - (a.rating ?? -1) ||
              a.name.localeCompare(b.name, "fr"),
          )
          .map((g) => ({ id: g.id, name: g.name })),
      };
    }
  }
  return null;
}

/** « Tu as déjà 3 jeux « Pose d'ouvriers » qui se jouent au même nombre ». */
export function overlapTitle(overlap: Overlap): string {
  const n = overlap.games.length;
  return `Tu as déjà ${n} jeux « ${overlap.tag} » qui se jouent au même nombre`;
}
