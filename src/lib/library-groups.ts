// Découpe la ludothèque en sections selon le tri choisi : A, B, C… pour
// le tri par nom, « Jamais sortis », « Plus d'un an »… pour les oubliés,
// les étoiles pour la note, etc. Chaque section porte un intertitre.
//
// Logique pure, testée. L'ordre DANS une section reste celui du tri
// (sortLibraryGames) ; l'ordre DES sections est fixé ici (rang croissant),
// pour ne pas dépendre de l'ordre de la base : Postgres peut classer
// « Échecs » après « Zombicide » selon sa collation, ce qui créerait deux
// sections « E ».

import type { LibrarySort, PlayStatsByGame } from "@/lib/library-filters";
import type { GameWithNote } from "@/server/games";
import { ratingTier } from "@/lib/rating";

export type LibraryGroup = {
  /** Clé stable (sert de key React et d'ancre). */
  key: string;
  /** Intertitre affiché. */
  label: string;
  /**
   * Tri « Mes préférés » : le palier (1 à 5 étoiles), que l'intertitre
   * dessine en pastille colorée. Absent ailleurs et pour les non notés.
   */
  tier?: number;
  games: GameWithNote[];
};

type Slot = { rank: number; label: string; tier?: number };

/**
 * Les paliers de la tier list, du 5★ au 1★ : les étoiles restent la
 * donnée (PersonalGameNote.rating), le mot dit ce qu'elles veulent dire.
 */
export const RATING_TIERS: Record<number, string> = {
  5: "Les reliques sacrées",
  4: "Toujours partant",
  3: "Pourquoi pas",
  2: "Faut me motiver",
  1: "Bon pour la brocante",
};

/** Intertitre des jeux pas encore notés, en tri « Mes préférés ». */
export const UNRATED_LABEL = "En attente du verdict";

const DAY_MS = 86_400_000;

/** Lettre de section d'un nom : sans accent, en majuscule ; « # » sinon. */
export function initialOf(name: string): string {
  const first = name
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .charAt(0)
    .toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}

function slotFor(
  game: GameWithNote,
  sort: LibrarySort,
  stats: PlayStatsByGame,
  now: Date,
): Slot {
  const s = stats.get(game.id);

  switch (sort) {
    case "nom": {
      const letter = initialOf(game.name);
      // « # » (noms en chiffres ou symboles) après le Z, comme un répertoire.
      return {
        rank: letter === "#" ? 99 : letter.charCodeAt(0),
        label: letter,
      };
    }

    case "dormance": {
      if (game.wishlist) return { rank: 9, label: "Wishlist" };
      if (!s) {
        return game.playedBefore
          ? { rank: 1, label: "Joués avant le journal" }
          : { rank: 0, label: "Jamais sortis" };
      }
      const days = (now.getTime() - s.lastPlayedAt.getTime()) / DAY_MS;
      if (days >= 365)
        return { rank: 2, label: "Pas sortis depuis plus d'un an" };
      if (days >= 180) return { rank: 3, label: "Entre 6 mois et un an" };
      if (days >= 30) return { rank: 4, label: "Entre 1 et 6 mois" };
      return { rank: 5, label: "Sortis ce mois-ci" };
    }

    case "note": {
      const r = game.personalNote?.rating ?? null;
      if (r == null) return { rank: 9, label: UNRATED_LABEL };
      // Demi-étoiles : 4,5 rejoint le palier « 4 ».
      const tier = ratingTier(r);
      return { rank: 5 - tier, label: RATING_TIERS[tier], tier };
    }

    case "bgg": {
      const r = game.bggRating;
      if (r == null) return { rank: 9, label: "Sans note BGG" };
      if (r >= 8) return { rank: 0, label: "8 et plus sur BGG" };
      if (r >= 7) return { rank: 1, label: "Entre 7 et 8" };
      if (r >= 6) return { rank: 2, label: "Entre 6 et 7" };
      return { rank: 3, label: "Moins de 6" };
    }

    case "joueurs": {
      if (game.minPlayers <= 1) return { rank: 0, label: "Dès 1 joueur" };
      if (game.minPlayers === 2) return { rank: 1, label: "Dès 2 joueurs" };
      return { rank: 2, label: "Dès 3 joueurs" };
    }

    case "duree": {
      const d = game.durationMax ?? game.durationMin;
      if (d == null) return { rank: 9, label: "Durée inconnue" };
      if (d <= 30) return { rank: 0, label: "30 min ou moins" };
      if (d <= 60) return { rank: 1, label: "Jusqu'à une heure" };
      if (d <= 120) return { rank: 2, label: "Jusqu'à deux heures" };
      return { rank: 3, label: "Plus de deux heures" };
    }

    case "complexite": {
      const c = game.complexity;
      if (c == null) return { rank: 9, label: "Complexité inconnue" };
      if (c <= 2) return { rank: 0, label: "Léger" };
      if (c <= 3) return { rank: 1, label: "Familial +" };
      return { rank: 2, label: "Expert" };
    }

    case "age": {
      const a = game.minAge;
      if (a == null) return { rank: 99, label: "Âge non indiqué" };
      return { rank: a, label: `Dès ${a} ans` };
    }

    case "prix":
      return game.personalNote?.priceCents != null
        ? { rank: 0, label: "Avec un prix" }
        : { rank: 9, label: "Sans prix" };

    case "rangement":
      // L'ordre des lieux vient du tri : le rang ne fait que les garder.
      return game.storageLocation
        ? { rank: 0, label: game.storageLocation }
        : { rank: 9, label: "Sans rangement" };

    case "parties": {
      if (game.wishlist) return { rank: 9, label: "Wishlist" };
      const n = s?.playCount ?? 0;
      if (n >= 10) return { rank: 0, label: "10 parties et plus" };
      if (n >= 5) return { rank: 1, label: "De 5 à 9 parties" };
      if (n >= 2) return { rank: 2, label: "De 2 à 4 parties" };
      if (n === 1) return { rank: 3, label: "Une partie" };
      return game.playedBefore
        ? { rank: 4, label: "Joués avant le journal" }
        : { rank: 5, label: "Jamais joués" };
    }
  }
}

/**
 * Range les jeux (déjà triés) en sections. Les sections vides n'existent
 * pas ; l'ordre des jeux dans chaque section est conservé.
 */
export function groupLibraryGames(
  games: GameWithNote[],
  sort: LibrarySort,
  stats: PlayStatsByGame,
  now: Date = new Date(),
): LibraryGroup[] {
  const groups = new Map<string, LibraryGroup & { rank: number }>();
  for (const game of games) {
    const { rank, label, tier } = slotFor(game, sort, stats, now);
    let group = groups.get(label);
    if (!group) {
      group = { key: `${sort}-${rank}`, label, tier, games: [], rank };
      groups.set(label, group);
    }
    group.games.push(game);
  }
  // Tri stable : à rang égal (les lieux de rangement), l'ordre d'arrivée,
  // donc celui du tri, est conservé.
  const ordered = [...groups.values()].sort((a, b) => a.rank - b.rank);
  // Tri par nom : la base renvoie l'ordre de SA collation ; on remet
  // chaque lettre dans l'ordre français (« Écrous » avec les E).
  if (sort === "nom") {
    for (const g of ordered) {
      g.games.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    }
  }
  return ordered.map(({ key, label, tier, games: g }) =>
    tier == null ? { key, label, games: g } : { key, label, tier, games: g },
  );
}

/** Le même classement à l'envers : sections et jeux dans chaque section. */
export function reverseGroups(groups: LibraryGroup[]): LibraryGroup[] {
  return [...groups]
    .reverse()
    .map((group) => ({ ...group, games: [...group.games].reverse() }));
}
