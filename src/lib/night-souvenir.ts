// Ce que raconte la carte souvenir d'une soirée — logique pure.
//
// La carte (app/n/[shareCode]/souvenir/route.tsx) est une image à partager
// le lendemain : les jeux joués, qui a gagné, et qui était là. Ce module
// décide QUOI y mettre ; la route ne fait que dessiner.

import { nightResultSentence, type NightPlayResult } from "@/lib/night-result";

/** Jeux affichés sur la carte : au-delà, « et 2 autres jeux ». */
export const SOUVENIR_MAX_GAMES = 4;
/** Dés des présents affichés : au-delà, un « +3 ». */
export const SOUVENIR_MAX_PEOPLE = 8;

export type SouvenirGame = {
  name: string;
  /** Couverture BGG, si le jeu en a une. */
  cover: string | null;
  /** « Léa l'emporte avec 42 points », « Vous y avez joué »… */
  sentence: string;
};

export type Souvenir = {
  games: SouvenirGame[];
  /** Jeux joués qui ne tiennent pas sur la carte. */
  moreGames: number;
  people: string[];
  /** Présents qui ne tiennent pas sur la carte. */
  morePeople: number;
  /** Tous les jeux joués et tous les présents, pour la ligne de bas. */
  totalGames: number;
  totalPeople: number;
};

/**
 * La carte d'une soirée, ou null s'il n'y a rien à raconter : une soirée
 * sans aucun jeu marqué « joué » n'a pas de souvenir à partager.
 *
 * Les présents sont ceux qui ont répondu oui, organisateur compris s'il
 * figure parmi eux, dans l'ordre d'arrivée et sans doublon de prénom.
 */
export function buildSouvenir(
  results: (NightPlayResult & { cover: string | null })[],
  yesNames: readonly string[],
): Souvenir | null {
  const played = results.filter((r) => r.wasPlayed);
  if (played.length === 0) return null;

  const games = played.slice(0, SOUVENIR_MAX_GAMES).map((r) => ({
    name: r.gameName,
    cover: r.cover,
    sentence: nightResultSentence(r) ?? "Vous y avez joué",
  }));

  const seen = new Set<string>();
  const everyone: string[] = [];
  for (const raw of yesNames) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    everyone.push(name);
  }

  return {
    games,
    moreGames: played.length - games.length,
    people: everyone.slice(0, SOUVENIR_MAX_PEOPLE),
    morePeople: Math.max(0, everyone.length - SOUVENIR_MAX_PEOPLE),
    totalGames: played.length,
    totalPeople: everyone.length,
  };
}

/** « 3 jeux · 6 joueurs », pour le bas de la carte. */
export function souvenirFootline(s: Pick<Souvenir, "totalGames" | "totalPeople">): string {
  const games = `${s.totalGames} jeu${s.totalGames > 1 ? "x" : ""}`;
  if (s.totalPeople === 0) return games;
  return `${games} · ${s.totalPeople} joueur${s.totalPeople > 1 ? "s" : ""}`;
}
