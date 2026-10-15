// Agrégation pure des classements d'invités.
//
// Séparé de `src/server/leaderboard.ts` (qui fait les requêtes Prisma +
// `server-only`) pour rendre la logique testable sans DB. Ces fonctions
// prennent les lignes brutes déjà chargées et renvoient les classements.
//
// Particularité métier : on n'a pas d'identifiant stable des invités
// (cookieId change si l'utilisateur efface ses cookies), donc on groupe
// par NOM NORMALISÉ (trim + lowercase). La graphie affichée est la plus
// récente (joinedAt max) vue pour ce groupe.
//
// Ne JAMAIS importer `server-only` ici : ce module doit rester importable
// depuis les tests (environnement node).

import { normalizePlayerName } from "@/lib/player-name";

export type GuestLeaderboardEntry = {
  /** Nom affiché (graphie la plus récente vue pour ce groupe). */
  name: string;
  /** Nombre de soirées distinctes où l'invité a répondu YES. */
  nightCount: number;
};

export type WinnerLeaderboardEntry = {
  /** Nom affiché (graphie la plus récente). */
  name: string;
  /** Nombre de parties remportées sur la période. */
  winCount: number;
  /** Nombre total de parties jouées où ce participant était présent. */
  totalPlays: number;
  /** Pourcentage 0..100 (entier arrondi, borné). totalPlays=0 → 0. */
  winRate: number;
};

/** Ligne participant minimale nécessaire à l'agrégation. */
export type ParticipantRow = {
  name: string;
  nightId: string;
  joinedAt: Date;
};

/** Ligne « gagnant d'une partie » (winnerParticipant peut être null). */
export type WinnerRow = {
  winnerParticipant: { name: string } | null;
};

/** Nombre de parties jouées (wasPlayed=true) par soirée. */
export type PlayedByNightRow = {
  nightId: string;
  count: number;
};

/**
 * Classe les invités par nombre de soirées distinctes où ils étaient
 * présents (rows = participants ayant répondu YES). Groupé par nom
 * normalisé, trié desc, tronqué à `take`.
 */
export function aggregatePresentGuests(
  rows: ParticipantRow[],
  take = 10,
): GuestLeaderboardEntry[] {
  const groups = new Map<
    string,
    { name: string; latestAt: Date; nightIds: Set<string> }
  >();

  for (const p of rows) {
    const key = normalizePlayerName(p.name);
    if (key === "") continue;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        name: p.name,
        latestAt: p.joinedAt,
        nightIds: new Set([p.nightId]),
      });
    } else {
      existing.nightIds.add(p.nightId);
      if (p.joinedAt > existing.latestAt) {
        existing.latestAt = p.joinedAt;
        existing.name = p.name;
      }
    }
  }

  return [...groups.values()]
    .map((g) => ({ name: g.name, nightCount: g.nightIds.size }))
    .sort((a, b) => b.nightCount - a.nightCount)
    .slice(0, take);
}

/**
 * Classe les invités par nombre de victoires.
 *
 * - `winners` : une ligne par partie gagnée (winnerParticipant.name).
 * - `participants` : présents (YES + MAYBE) — sert à cumuler `totalPlays`.
 * - `playedByNight` : nb de parties jouées par soirée (dénominateur).
 *
 * totalPlays d'un invité = somme des parties jouées dans les soirées où il
 * était présent (approximation MVP : on ne tracke pas la présence par jeu).
 *
 * winRate est borné à 100 : un gagnant absent des présents (ex: RSVP NO)
 * sous-estimerait le dénominateur et dépasserait 100% sans ce garde-fou.
 *
 * Tri sur winCount (victoires absolues), pas sur winRate, pour ne pas faire
 * remonter un invité venu 1 fois avec 1 victoire (100%) au-dessus des
 * habitués.
 */
export function aggregateWinningGuests(
  winners: WinnerRow[],
  participants: ParticipantRow[],
  playedByNight: PlayedByNightRow[],
  take = 10,
): WinnerLeaderboardEntry[] {
  // Comptage des victoires par nom normalisé.
  const wins = new Map<string, { name: string; count: number }>();
  for (const ng of winners) {
    if (!ng.winnerParticipant) continue;
    const key = normalizePlayerName(ng.winnerParticipant.name);
    if (key === "") continue;
    const existing = wins.get(key);
    if (!existing) {
      wins.set(key, { name: ng.winnerParticipant.name, count: 1 });
    } else {
      existing.count++;
    }
  }

  // Dénominateur : nb de parties jouées par soirée.
  const totalPlayedByNightId = new Map<string, number>();
  for (const row of playedByNight) {
    totalPlayedByNightId.set(row.nightId, row.count);
  }

  // Cumul de totalPlays par nom normalisé.
  const playsByName = new Map<
    string,
    { name: string; latestAt: Date; totalPlays: number }
  >();
  for (const p of participants) {
    const key = normalizePlayerName(p.name);
    if (key === "") continue;
    const playsInThisNight = totalPlayedByNightId.get(p.nightId) ?? 0;
    const existing = playsByName.get(key);
    if (!existing) {
      playsByName.set(key, {
        name: p.name,
        latestAt: p.joinedAt,
        totalPlays: playsInThisNight,
      });
    } else {
      existing.totalPlays += playsInThisNight;
      if (p.joinedAt > existing.latestAt) {
        existing.latestAt = p.joinedAt;
        existing.name = p.name;
      }
    }
  }

  // Une ligne par nom ayant au moins une victoire.
  const entries: WinnerLeaderboardEntry[] = [];
  for (const [key, w] of wins) {
    const plays = playsByName.get(key);
    const totalPlays = plays?.totalPlays ?? 0;
    const displayName = plays?.name ?? w.name;
    entries.push({
      name: displayName,
      winCount: w.count,
      totalPlays,
      winRate:
        totalPlays > 0
          ? Math.min(100, Math.round((w.count / totalPlays) * 100))
          : 0,
    });
  }

  return entries.sort((a, b) => b.winCount - a.winCount).slice(0, take);
}
