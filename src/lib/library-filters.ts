// Types et logique de filtrage partagés entre /library et /wishlist.
//
// Pourquoi factoriser ?
//   Les deux pages servent la même UX (recherche, tags, joueurs, etc.)
//   et le filtrage va continuer de s'enrichir (multi-tags, extensions,
//   vue table/grid). Avoir une seule source de vérité évite les drifts.
//
// Les filtres sont appliqués côté serveur en JS post-fetch — volume <
// 200 jeux donc inutile de passer par Prisma where qui complique vite.

import type { GameWithNote } from "@/server/games";

/** Valeurs des filtres + état d'affichage de la bibliothèque/wishlist. */
export type LibraryFilterValues = {
  /** Recherche texte (nom, description, éditeur, designer). */
  q: string;
  /** Nombre de joueurs cible — match si minPlayers ≤ N ≤ maxPlayers. */
  players: number | null;
  /** Durée max en minutes — match si durationMax (ou durationMin) ≤ N. */
  maxDuration: number | null;
  /** Complexité max — match si complexity ≤ N. */
  maxComplexity: number | null;
  /**
   * Tags requis (AND). Un jeu match si TOUS les tags cochés sont présents
   * sur le jeu. Plus restrictif que OR mais plus précis pour cibler.
   */
  typeIds: string[];
  /** Si true, masque les jeux dont parentGame != null (les extensions). */
  hideExtensions: boolean;
  /** Mode d'affichage. "grid" par défaut, "table" pour la vue dense. */
  view: "grid" | "table";
  /**
   * "all" (defaut), "owned" (en collection), "wishlist" (souhaite).
   * Pas exposé dans l'UI sur /library ni /wishlist (statut implicite),
   * mais conservé pour compatibilité.
   */
  status: "all" | "owned" | "wishlist";
};

/** Lit un nombre depuis searchParams, retourne null si invalide ou absent. */
function readNumberParam(v: string | string[] | undefined): number | null {
  if (typeof v !== "string" || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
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

function readViewParam(
  v: string | string[] | undefined,
): "grid" | "table" {
  // Vue table par défaut : pour les collections > 10 jeux, la table dense
  // est plus efficace pour parcourir. L'utilisateur peut basculer en
  // grille pour le visuel via le toggle.
  return v === "grid" ? "grid" : "table";
}

/**
 * Parse les searchParams Next.js en LibraryFilterValues. Conserve les
 * valeurs invalides comme défaut (filtre absent) plutôt que de throw.
 */
export function parseLibraryFilters(
  sp: Record<string, string | string[] | undefined>,
): LibraryFilterValues {
  return {
    q: readStringParam(sp.q),
    players: readNumberParam(sp.players),
    maxDuration: readNumberParam(sp.maxDuration),
    maxComplexity: readNumberParam(sp.maxComplexity),
    typeIds: readStringListParam(sp.tags),
    hideExtensions: readBoolParam(sp.hideExt),
    view: readViewParam(sp.view),
    // Pas de UI : on force "owned" côté /library et la page /wishlist
    // n'utilise pas ce champ (forcément wishlist). Default "all" pour
    // garder le type cohérent.
    status: "all",
  };
}

/**
 * Applique les filtres à une liste de jeux. Filtrage AND : un jeu doit
 * satisfaire TOUS les critères actifs (filtres null/vides = inactifs).
 *
 * Pour les tags : un jeu doit avoir tous les tags requis simultanément
 * (AND inter-tags, sans logique catégorielle particulière).
 */
export function applyLibraryFilters(
  games: GameWithNote[],
  f: LibraryFilterValues,
): GameWithNote[] {
  return games.filter((g) => {
    // Recherche texte sur les champs textuels concaténés. Sensible aux
    // accents (toLowerCase suffit, on ne normalise pas — coût marginal
    // pour gain marginal sur une biblio FR de jeux étiquetés "à la main").
    if (f.q) {
      const needle = f.q.toLowerCase();
      const haystack = [g.name, g.description, g.publisher, g.designer]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    if (f.players != null) {
      if (g.minPlayers > f.players || g.maxPlayers < f.players) return false;
    }
    if (f.maxDuration != null) {
      // On regarde la durée max (ou min si max absent). Si les deux sont
      // absents, on garde le jeu (pas d'info, pas d'exclusion).
      const dur = g.durationMax ?? g.durationMin;
      if (dur != null && dur > f.maxDuration) return false;
    }
    if (f.maxComplexity != null) {
      if (g.complexity != null && g.complexity > f.maxComplexity) return false;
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
 * Retire de la liste les extensions dont le jeu de base est aussi présent :
 * elles sont alors rangées dans le dépliant de leur parent (grille ET table)
 * au lieu d'une entrée indépendante. Une extension dont le parent est
 * filtré/absent garde son entrée propre (sinon elle serait introuvable).
 */
export function foldExtensionsUnderParents(
  games: GameWithNote[],
): GameWithNote[] {
  const visibleIds = new Set(games.map((g) => g.id));
  return games.filter(
    (g) => !(g.parentGame && visibleIds.has(g.parentGame.id)),
  );
}

/** True si au moins un filtre est actif (pour afficher "X sur Y" + reset). */
export function hasActiveFilters(f: LibraryFilterValues): boolean {
  return (
    f.q !== "" ||
    f.players != null ||
    f.maxDuration != null ||
    f.maxComplexity != null ||
    f.typeIds.length > 0 ||
    f.hideExtensions
  );
}
