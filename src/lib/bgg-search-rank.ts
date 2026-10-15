// Recherche BGG : reconnaître un lien ou un numéro, et classer les
// résultats. Logique pure — testable sans réseau, utilisable côté client
// (l'écran de recherche s'en sert pour savoir qu'un lien est valide).
//
// Pourquoi classer nous-mêmes ? L'API /search de BGG renvoie TOUT ce qui
// contient le texte, dans un ordre sans rapport avec la pertinence :
// chercher « catan » ramène des dizaines d'extensions, de promos et de
// fan-made, avec le jeu de base perdu au milieu. On garde donc les
// meilleurs candidats, on apprend leur popularité (nombre de notes BGG),
// et on trie.

import { normalizePlayerName } from "@/lib/player-name";
import type { BggGameDetails, BggSearchResult } from "@/lib/bgg-parse";

export type BggIdInput = {
  id: number;
  /**
   * "url" : un lien de page BGG — on ne cherche QUE ce jeu.
   * "number" : un nombre seul — ce peut être un identifiant, ou le nom
   * d'un jeu (« 1830 », « 7 Wonders » tronqué…) : on fait les deux.
   */
  kind: "url" | "number";
};

/**
 * Reconnaît un identifiant BGG dans ce que l'utilisateur a collé :
 *   - https://boardgamegeek.com/boardgame/13/catan
 *   - boardgamegeek.com/boardgameexpansion/325/catan-seafarers
 *   - 13
 */
export function parseBggIdInput(input: string): BggIdInput | null {
  const s = input.trim();
  if (s === "") return null;

  const url = s.match(
    /boardgamegeek\.com\/(?:boardgame|boardgameexpansion|boardgameaccessory|thing)\/(\d+)/i,
  );
  if (url) return toId(url[1], "url");

  if (/^\d{1,7}$/.test(s)) return toId(s, "number");
  return null;
}

function toId(raw: string, kind: BggIdInput["kind"]): BggIdInput | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? { id, kind } : null;
}

/**
 * Proximité d'un nom avec la recherche :
 *   3 = identique, 2 = commence par, 1 = contient, 0 = le reste.
 * Comparaison sans casse ni accents : « catane » doit trouver « Catane ».
 */
export function matchScore(name: string, query: string): number {
  const n = normalizePlayerName(name);
  const q = normalizePlayerName(query);
  if (q === "") return 0;
  if (n === q) return 3;
  if (n.startsWith(q)) return 2;
  if (n.includes(q)) return 1;
  return 0;
}

/**
 * Les candidats à enrichir : ceux dont le nom colle le mieux à la
 * recherche, dans la limite de `max` (un appel /thing groupé).
 * Tri stable : à score égal, l'ordre de BGG est conservé.
 */
export function pickSearchCandidates(
  results: BggSearchResult[],
  query: string,
  max: number,
): BggSearchResult[] {
  // Un même jeu peut revenir deux fois (nom principal + nom alternatif) :
  // on garde la version au meilleur score.
  const best = new Map<number, { r: BggSearchResult; score: number; i: number }>();
  results.forEach((r, i) => {
    const score = matchScore(r.name, query);
    const prev = best.get(r.bggId);
    if (!prev || score > prev.score) best.set(r.bggId, { r, score, i });
  });
  return [...best.values()]
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .map((x) => x.r);
}

/** Fusionne un résultat de recherche avec les détails /thing du jeu. */
export function enrichResult(
  r: BggSearchResult,
  d: BggGameDetails | undefined,
): BggSearchResult {
  if (!d) return r;
  return {
    ...r,
    primaryName: d.name && d.name !== r.name ? d.name : null,
    yearPublished: r.yearPublished ?? d.yearPublished,
    isExpansion: r.isExpansion || d.isExpansion,
    thumbnailUrl: d.thumbnailUrl,
    minPlayers: d.minPlayers,
    maxPlayers: d.maxPlayers,
    minPlayTime: d.minPlayTime,
    maxPlayTime: d.maxPlayTime,
    usersRated: d.usersRated,
  };
}

/** Un résultat de recherche à partir des seuls détails (ajout par lien). */
export function resultFromDetails(d: BggGameDetails): BggSearchResult {
  return enrichResult(
    {
      bggId: d.bggId,
      name: d.name,
      yearPublished: d.yearPublished,
      isExpansion: d.isExpansion,
    },
    d,
  );
}

/**
 * Ordre d'affichage : le nom identique d'abord (on a tapé le titre exact,
 * c'est lui qu'on veut), puis les plus populaires, les extensions après
 * les jeux de base à popularité comparable.
 */
export function rankSearchResults(
  results: BggSearchResult[],
  query: string,
): BggSearchResult[] {
  return results
    .map((r, i) => ({ r, i, exact: matchScore(r.name, query) === 3 }))
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        (b.r.usersRated ?? -1) - (a.r.usersRated ?? -1) ||
        Number(a.r.isExpansion) - Number(b.r.isExpansion) ||
        a.i - b.i,
    )
    .map((x) => x.r);
}
