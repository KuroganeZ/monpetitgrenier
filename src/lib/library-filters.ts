// Types et logique de filtrage de la ludothèque.
//
// Pourquoi factoriser ?
//   Les deux pages servent la même UX (recherche, tags, joueurs, etc.)
//   et le filtrage va continuer de s'enrichir (multi-tags, extensions,
//   vue table/grid). Avoir une seule source de vérité évite les drifts.
//
// Les filtres sont appliqués côté serveur en JS post-fetch — volume <
// 200 jeux donc inutile de passer par Prisma where qui complique vite.

import { isShelf, SHELVES, type ShelfKey } from "./library-shelves";
import { formatRating, parseRating } from "./rating";

/**
 * Ordres d'affichage de la bibliothèque.
 *   - note     : mes préférés d'abord (défaut)
 *   - nom      : alphabétique (ordre déjà rendu par listGames)
 *   - dormance : les oubliés d'abord (jamais sortis, puis joués « avant
 *                le journal », puis du plus ancien au plus récent)
 *   - bgg      : les mieux notés sur BoardGameGeek d'abord
 *   - parties  : les plus joués d'abord
 * Et ceux qu'on obtient en cliquant sur une colonne du tableau :
 *   - joueurs, duree, complexite, age : du plus petit au plus grand
 *   - prix : du plus cher au moins cher
 *   - rangement : par lieu de rangement, dans l'ordre alphabétique
 */
export const LIBRARY_SORTS = [
  "note",
  "nom",
  "dormance",
  "bgg",
  "parties",
  "joueurs",
  "duree",
  "complexite",
  "age",
  "prix",
  "rangement",
] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];
export const GUEST_LIBRARY_SORTS = ["note", "nom", "bgg", "joueurs", "duree", "complexite", "age"] as const satisfies readonly LibrarySort[];
export function isGuestLibrarySort(sort: LibrarySort) {
  return (GUEST_LIBRARY_SORTS as readonly LibrarySort[]).includes(sort);
}


/**
 * Le tri à l'ouverture de la ludothèque : on retrouve ses préférés tout
 * de suite, plutôt qu'un répertoire alphabétique. Omis de l'adresse.
 */
export const DEFAULT_LIBRARY_SORT: LibrarySort = "note";

/** Agrégats du journal utilisés par les tris (cf. getPlayAggregates). */
export type PlayStatsByGame = Map<
  string,
  { playCount: number; lastPlayedAt: Date }
>;

/** Valeurs des filtres + état d'affichage de la bibliothèque. */
export type LibraryFilterValues = {
  shelf?: ShelfKey;
  /** Recherche texte (nom, description, éditeur, designer, rangement). */
  q: string;
  /** Nombre de joueurs cible — match si minPlayers ≤ N ≤ maxPlayers. */
  players: number | null;
  /** Durée max en minutes — match si durationMax (ou durationMin) ≤ N. */
  maxDuration: number | null;
  /** Complexité max — match si complexity ≤ N. */
  maxComplexity: number | null;
  /**
   * Complexité min — match si complexity ≥ N. Posé par les envies de
   * l'accueil (« Envie de réfléchir »), pas par le panneau « Filtres » :
   * il se retire par sa pastille.
   */
  minComplexity: number | null;
  /**
   * Note perso minimale, en points sur 10 (1..10 par pas de 0,5).
   */
  minRating: number | null;
  /**
   * Tags requis (AND). Un jeu match si TOUS les tags cochés sont présents
   * sur le jeu. Plus restrictif que OR mais plus précis pour cibler.
   */
  typeIds: string[];
  /**
   * Avec une durée max ou une complexité max : écarte les jeux dont on ne
   * connaît pas la durée ou la complexité (sans lui, ils passent : pas
   * d'info, pas d'exclusion). Posé par les envies de l'accueil, pour que
   * « En 30 min » ne promette que des jeux qui tiennent en 30 minutes.
   */
  knownOnly: boolean;
  /** Seulement les fiches à compléter : sans durée ou sans complexité. */
  incomplete: boolean;
  /** Si true, masque les jeux dont parentGame != null (les extensions). */
  hideExtensions: boolean;
  /** Mode d'affichage. "grid" (couvertures) par défaut, "table" pour le tableau. */
  view: "grid" | "table";
  /** Ordre d'affichage. DEFAULT_LIBRARY_SORT (« note ») par défaut. */
  sort: LibrarySort;
  /** Le même tri, à l'envers (second clic sur une colonne). */
  reverse: boolean;
};

/** Lit un nombre depuis searchParams, retourne null si invalide ou absent. */
function readNumberParam(v: string | string[] | undefined): number | null {
  if (typeof v !== "string" || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Les anciens liens minRating=4 signifient 4/5, donc 8/10.
 * Les nouveaux liens utilisent minScore pour éviter toute ambiguïté. */
function readRatingParam(sp: Record<string, string | string[] | undefined>): number | null {
  const valid = (n: number | null, max: number): n is number =>
    n != null && Number.isInteger(n) && n >= 1 && n <= max;
  if (sp.minScore !== undefined) {
    return typeof sp.minScore === "string" ? parseRating(sp.minScore) : null;
  }
  const old = readNumberParam(sp.minRating);
  return valid(old, 5) ? old * 2 : null;
}

function readStringParam(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : "";
}

/** Lit une liste de strings depuis searchParams (séparées par virgule). */
function readStringListParam(v: string | string[] | undefined): string[] {
  if (typeof v !== "string" || v === "") return [];
  return v
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function readBoolParam(v: string | string[] | undefined): boolean {
  return typeof v === "string" && (v === "1" || v === "true");
}

function readSortParam(v: string | string[] | undefined): LibrarySort {
  return typeof v === "string" &&
    (LIBRARY_SORTS as readonly string[]).includes(v)
    ? (v as LibrarySort)
    : DEFAULT_LIBRARY_SORT;
}

function readViewParam(v: string | string[] | undefined): "grid" | "table" {
  // Les couvertures par défaut : on reconnaît les boîtes d'un coup d'œil.
  // Le tableau (tri par colonne, plus de jeux à la fois) reste à un toucher.
  return v === "table" ? "table" : "grid";
}

/**
 * Parse les searchParams Next.js en LibraryFilterValues. Conserve les
 * valeurs invalides comme défaut (filtre absent) plutôt que de throw.
 */
export function parseLibraryFilters(
  sp: Record<string, string | string[] | undefined>,
): LibraryFilterValues {
  return {
    ...(isShelf(sp.rayon) ? { shelf: sp.rayon } : {}),
    q: readStringParam(sp.q),
    players: readNumberParam(sp.players),
    maxDuration: readNumberParam(sp.maxDuration),
    maxComplexity: readNumberParam(sp.maxComplexity),
    minComplexity: readNumberParam(sp.minComplexity),
    minRating: readRatingParam(sp),
    typeIds: readStringListParam(sp.tags),
    knownOnly: readBoolParam(sp.connus),
    incomplete: readBoolParam(sp.incomplet),
    hideExtensions: readBoolParam(sp.hideExt),
    view: readViewParam(sp.view),
    sort: readSortParam(sp.sort),
    reverse: sp.ordre === "inverse",
  };
}

/** Les paramètres propriétaires n'ont aucune sémantique dans le catalogue
 * invité: ne pas fabriquer de statut, ni de prix, ni de compteur de parties. */
export function parseGuestLibraryFilters(sp: Record<string, string | string[] | undefined>): LibraryFilterValues {
  const f = parseLibraryFilters(sp);
  return { ...f, q: f.q.trim().slice(0,100), shelf: f.shelf === "extensions" ? "extensions" : undefined,
    sort: isGuestLibrarySort(f.sort) ? f.sort : DEFAULT_LIBRARY_SORT, incomplete: false };
}

/**
 * Ce que le filtrage lit d'un jeu. Un GameWithNote convient tel quel ;
 * le panneau « Filtres » reçoit des FilterFacet, beaucoup plus légers,
 * pour compter les jeux dans le navigateur sans attendre le serveur.
 */
export type FilterableGame = {
  name: string;
  description?: string | null;
  publisher?: string | null;
  designer?: string | null;
  /** Lieu de rangement : chercher « salon » trouve ce qui y est rangé. */
  storageLocation?: string | null;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number | null;
  durationMax: number | null;
  complexity: number | null;
  personalNote: { rating: number | null } | null;
  types: { id: string }[];
  parentGame: { id: string } | null;
};

/** Une fiche à compléter : sans durée ou sans complexité. */
export function isIncomplete(
  g: Pick<FilterableGame, "durationMin" | "durationMax" | "complexity">,
): boolean {
  return (g.durationMax ?? g.durationMin) == null || g.complexity == null;
}

/**
 * Applique les filtres à une liste de jeux. Filtrage AND : un jeu doit
 * satisfaire TOUS les critères actifs (filtres null/vides = inactifs).
 *
 * Pour les tags : un jeu doit avoir tous les tags requis simultanément
 * (AND inter-tags, sans logique catégorielle particulière).
 */
export function applyLibraryFilters<G extends FilterableGame>(
  games: G[],
  f: LibraryFilterValues,
): G[] {
  const normalize = (text: string) => text.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replaceAll("œ", "oe").replaceAll("’", "'");
  const needle = normalize(f.q.trim());
  return games.filter((g) => {
    if (needle) {
      const haystack = [
        g.name,
        g.description,
        g.publisher,
        g.designer,
        g.storageLocation,
      ]
        .filter(Boolean)
        .join(" ");
      if (!normalize(haystack).includes(needle)) return false;
    }
    if (f.players != null) {
      if (g.minPlayers > f.players || g.maxPlayers < f.players) return false;
    }
    if (f.maxDuration != null) {
      // On regarde la durée max (ou min si max absent). Si les deux sont
      // absents, on garde le jeu (pas d'info, pas d'exclusion) — sauf
      // avec knownOnly, qui ne garde que ce dont on est sûr.
      const dur = g.durationMax ?? g.durationMin;
      if (dur == null ? f.knownOnly : dur > f.maxDuration) return false;
    }
    if (f.maxComplexity != null) {
      if (g.complexity == null ? f.knownOnly : g.complexity > f.maxComplexity) {
        return false;
      }
    }
    if (f.incomplete && !isIncomplete(g)) return false;
    if (f.minComplexity != null) {
      // Sans complexité connue = exclu : demander un jeu « costaud » veut
      // dire « ceux dont on sait qu'ils le sont » (comme pour la note).
      if (g.complexity == null || g.complexity < f.minComplexity) return false;
    }
    if (f.minRating != null) {
      // Pas de note = exclu quand on filtre par note (contrairement aux
      // filtres de compatibilité où l'absence d'info n'exclut pas) :
      // demander « 8/10 et + » exige une note personnelle d'au moins 8.
      const rating = g.personalNote?.rating;
      if (rating == null || rating < f.minRating) return false;
    }
    if (f.typeIds.length > 0) {
      // AND : tous les tags requis doivent être présents sur le jeu.
      const gameTypeIds = new Set(g.types.map((t) => t.id));
      if (!f.typeIds.every((id) => gameTypeIds.has(id))) return false;
    }
    if (f.hideExtensions) {
      if (g.parentGame != null) return false;
    }
    return true;
  });
}

/**
 * Trie une liste de jeux selon l'ordre demandé. Fonction pure : les stats
 * de jeu viennent d'une Map fournie par l'appelant (cf. getPlayAggregates),
 * jamais d'un accès DB ici.
 *
 * Ne mute pas l'entrée. "nom" retourne la liste telle quelle — listGames
 * la fournit déjà triée alphabétiquement.
 *
 * Départage systématique par nom : sans lui, deux jeux à égalité (même
 * note, jamais joués…) s'afficheraient dans un ordre instable.
 *
 * "note" départage d'abord par nombre de parties : à note égale, le jeu
 * qu'on sort le plus est sans doute celui qu'on préfère. Les non notés
 * restent en ordre alphabétique, pour s'y retrouver.
 */
export type LibrarySortableGame = { id: string; name: string; minPlayers: number; maxPlayers: number; durationMin: number | null; durationMax: number | null; complexity: number | null; bggRating: number | null; minAge: number | null; personalNote: { rating: number | null; priceCents?: number | null } | null; storageLocation?: string | null; playedBefore?: boolean };

export function sortLibraryGames<T extends LibrarySortableGame>(
  games: T[],
  sort: LibrarySort,
  stats: PlayStatsByGame,
): T[] {
  if (sort === "nom") return games;

  const byName = (a: T, b: T) =>
    a.name.localeCompare(b.name, "fr");

  return [...games].sort((a, b) => {
    const sa = stats.get(a.id);
    const sb = stats.get(b.id);

    if (sort === "parties") {
      const diff = (sb?.playCount ?? 0) - (sa?.playCount ?? 0);
      return diff !== 0 ? diff : byName(a, b);
    }

    if (sort === "bgg") {
      // Sans note BGG (jeux manuels) en dernier.
      const diff = (b.bggRating ?? -1) - (a.bggRating ?? -1);
      return diff !== 0 ? diff : byName(a, b);
    }

    if (sort === "joueurs") {
      return (
        a.minPlayers - b.minPlayers ||
        a.maxPlayers - b.maxPlayers ||
        byName(a, b)
      );
    }

    if (sort === "duree") {
      const diff = ascending(duration(a), duration(b));
      return diff !== 0 ? diff : byName(a, b);
    }

    if (sort === "complexite") {
      const diff = ascending(a.complexity, b.complexity);
      return diff !== 0 ? diff : byName(a, b);
    }

    if (sort === "age") {
      const diff = ascending(a.minAge, b.minAge);
      return diff !== 0 ? diff : byName(a, b);
    }

    if (sort === "prix") {
      const pa = a.personalNote?.priceCents ?? -1;
      const pb = b.personalNote?.priceCents ?? -1;
      return pb - pa || byName(a, b);
    }

    if (sort === "rangement") {
      // Sans rangement en dernier.
      const la = a.storageLocation ?? "\uffff";
      const lb = b.storageLocation ?? "\uffff";
      return la.localeCompare(lb, "fr") || byName(a, b);
    }

    if (sort === "note") {
      // Non notés en dernier (-1), pas mélangés aux 1/10.
      const ra = a.personalNote?.rating ?? null;
      const rb = b.personalNote?.rating ?? null;
      const diff = (rb ?? -1) - (ra ?? -1);
      if (diff !== 0) return diff;
      if (ra != null) {
        const plays = (sb?.playCount ?? 0) - (sa?.playCount ?? 0);
        if (plays !== 0) return plays;
      }
      return byName(a, b);
    }

    // dormance : jamais sortis d'abord, puis les jeux joués « avant le
    // journal » (sans date : sans doute il y a longtemps), puis du plus
    // anciennement joué au plus récent.
    const ra = dormancyRank(a, sa?.lastPlayedAt ?? null);
    const rb = dormancyRank(b, sb?.lastPlayedAt ?? null);
    if (ra !== rb) return ra - rb;
    if (ra === 2) {
      const diff = sa!.lastPlayedAt.getTime() - sb!.lastPlayedAt.getTime();
      if (diff !== 0) return diff;
    }
    return byName(a, b);
  });
}

/** Durée de référence d'un jeu : la plus longue annoncée. */
function duration(game: LibrarySortableGame): number | null {
  return game.durationMax ?? game.durationMin;
}

/** Ordre croissant, les valeurs inconnues en dernier. */
function ascending(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a - b;
}

/** 0 = jamais sorti, 1 = déjà joué sans date, 2 = dernière partie datée. */
function dormancyRank(game: LibrarySortableGame, lastPlayedAt: Date | null): number {
  if (lastPlayedAt != null) return 2;
  return game.playedBefore ? 1 : 0;
}

/**
 * Retire de la liste les extensions dont le jeu de base est aussi présent :
 * elles sont alors rangées dans le dépliant de leur parent (grille ET table)
 * au lieu d'une entrée indépendante. Une extension dont le parent est
 * filtré/absent garde son entrée propre (sinon elle serait introuvable).
 */
export function foldExtensionsUnderParents<T extends { id: string; parentGame: { id: string } | null }>(
  games: T[],
): T[] {
  const visibleIds = new Set(games.map((g) => g.id));
  return games.filter(
    (g) => !(g.parentGame && visibleIds.has(g.parentGame.id)),
  );
}

/** True si au moins un filtre est actif (pour afficher "X sur Y" + reset). */
export function hasActiveFilters(f: LibraryFilterValues): boolean {
  return (
    f.shelf != null ||
    f.q !== "" ||
    f.players != null ||
    f.maxDuration != null ||
    f.maxComplexity != null ||
    f.minComplexity != null ||
    f.minRating != null ||
    f.typeIds.length > 0 ||
    f.incomplete ||
    f.hideExtensions
  );
}

/**
 * Les filtres réglés dans le panneau, remis à zéro : il ne reste que la
 * recherche et la complexité
 * minimale (que le panneau ne règle pas). Les jeux qui passent ce premier
 * tri sont ceux que le panneau compte.
 */
export function withoutPanelFilters(
  f: LibraryFilterValues,
): LibraryFilterValues {
  return {
    ...f,
    players: null,
    maxDuration: null,
    maxComplexity: null,
    minRating: null,
    typeIds: [],
    hideExtensions: false,
  };
}

/** Un jeu réduit à ce que lisent les filtres du panneau. */
export type FilterFacet = Omit<
  FilterableGame,
  "description" | "publisher" | "designer"
>;

/**
 * Prépare les jeux envoyés au panneau « Filtres ». La recherche est déjà
 * appliquée côté serveur (cf. withoutPanelFilters) : inutile d'envoyer
 * descriptions, éditeurs et auteurs, les champs les plus lourds.
 */
export function toFilterFacets(games: FilterableGame[]): FilterFacet[] {
  return games.map((g) => ({
    name: g.name,
    minPlayers: g.minPlayers,
    maxPlayers: g.maxPlayers,
    durationMin: g.durationMin,
    durationMax: g.durationMax,
    complexity: g.complexity,
    personalNote: g.personalNote ? { rating: g.personalNote.rating } : null,
    types: g.types.map((t) => ({ id: t.id })),
    parentGame: g.parentGame ? { id: g.parentGame.id } : null,
  }));
}

/**
 * L'adresse de la ludothèque pour ces filtres. Les valeurs par défaut
 * (tri « Mes préférés », tableau, tout) sont omises, comme le fait la barre de
 * filtres : une même vue a toujours la même adresse.
 */
export function libraryHref(f: LibraryFilterValues): string {
  const sp = new URLSearchParams();
  if (f.shelf) sp.set("rayon", f.shelf);
  if (f.q) sp.set("q", f.q);
  if (f.players != null) sp.set("players", String(f.players));
  if (f.maxDuration != null) sp.set("maxDuration", String(f.maxDuration));
  if (f.maxComplexity != null) sp.set("maxComplexity", String(f.maxComplexity));
  if (f.minComplexity != null) sp.set("minComplexity", String(f.minComplexity));
  if (f.minRating != null) sp.set("minScore", String(f.minRating));
  if (f.typeIds.length > 0) sp.set("tags", f.typeIds.join(","));
  // Sans durée max ni complexité max, « connus » ne change rien : omis.
  if (f.knownOnly && (f.maxDuration != null || f.maxComplexity != null)) {
    sp.set("connus", "1");
  }
  if (f.incomplete) sp.set("incomplet", "1");
  if (f.hideExtensions) sp.set("hideExt", "1");
  if (f.sort !== DEFAULT_LIBRARY_SORT) sp.set("sort", f.sort);
  if (f.reverse) sp.set("ordre", "inverse");
  if (f.view !== "grid") sp.set("view", f.view);
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

/** Le détail rend le même catalogue (y compris les recherches sans rayon,
 * la vue, les tris et les caractères spéciaux), sans double décodage. */
export function libraryGameHref(id: string, filters: LibraryFilterValues): string {
  const query = libraryHref(filters).slice(2);
  return `/library/${id}${query ? `?${new URLSearchParams({ retour: query })}` : ""}`;
}

/** Un filtre actif, son libellé, et les filtres une fois retiré. */
export type ActiveFilter = {
  key: string;
  label: string;
  without: LibraryFilterValues;
};

/**
 * Les filtres actifs (recherche comprise), dans l'ordre des pastilles.
 * Sert à l'état vide « Aucun jeu ne correspond » : chacun se retire d'un
 * toucher, sans rouvrir le panneau.
 */
export function describeActiveFilters(
  f: LibraryFilterValues,
  tags: { id: string; name: string; emoji: string | null }[],
): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  if (f.shelf) {
    out.push({ key: "rayon", label: SHELVES[f.shelf], without: { ...f, shelf: undefined } });
  }
  if (f.q)
    out.push({ key: "q", label: `« ${f.q} »`, without: { ...f, q: "" } });
  if (f.players != null) {
    out.push({
      key: "players",
      label: `${f.players} joueur${f.players > 1 ? "s" : ""}`,
      without: { ...f, players: null },
    });
  }
  if (f.maxDuration != null) {
    out.push({
      key: "maxDuration",
      label: `≤ ${f.maxDuration} min`,
      without: { ...f, maxDuration: null },
    });
  }
  if (f.maxComplexity != null) {
    out.push({
      key: "maxComplexity",
      label: `Complexité ≤ ${f.maxComplexity.toLocaleString("fr-FR")}`,
      without: { ...f, maxComplexity: null },
    });
  }
  if (f.minComplexity != null) {
    out.push({
      key: "minComplexity",
      label: `Complexité ≥ ${f.minComplexity.toLocaleString("fr-FR")}`,
      without: { ...f, minComplexity: null },
    });
  }
  if (f.minRating != null) {
    out.push({
      key: "minRating",
      label: `${formatRating(f.minRating)} et +`,
      without: { ...f, minRating: null },
    });
  }
  for (const id of f.typeIds) {
    const tag = tags.find((t) => t.id === id);
    if (!tag) continue;
    out.push({
      key: `tag-${id}`,
      label: `${tag.emoji ? `${tag.emoji} ` : ""}${tag.name}`,
      without: { ...f, typeIds: f.typeIds.filter((t) => t !== id) },
    });
  }
  if (f.incomplete) {
    out.push({
      key: "incomplete",
      label: "Fiches à compléter",
      without: { ...f, incomplete: false },
    });
  }
  if (f.hideExtensions) {
    out.push({
      key: "hideExt",
      label: "Sans extensions",
      without: { ...f, hideExtensions: false },
    });
  }
  return out;
}
