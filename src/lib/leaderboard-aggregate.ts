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
  /** Nombre de parties au journal auxquelles cet ami a joué. */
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

/** Un ami du carnet : ses victoires et ses parties au journal. */
export type PlayerWinsRow = {
  name: string;
  winCount: number;
  totalPlays: number;
};

/**
 * Classe les amis par victoires (nombre absolu, pas le taux : un ami venu
 * une fois et gagnant aurait 100 % et écraserait les habitués). À égalité,
 * le meilleur taux d'abord. Les amis sans victoire n'apparaissent pas.
 */
export function rankPlayerWinners(
  rows: PlayerWinsRow[],
  take = 10,
): WinnerLeaderboardEntry[] {
  return rows
    .filter((r) => r.winCount > 0)
    .map((r) => ({
      name: r.name,
      winCount: r.winCount,
      totalPlays: r.totalPlays,
      winRate:
        r.totalPlays > 0
          ? Math.min(100, Math.round((r.winCount / r.totalPlays) * 100))
          : 0,
    }))
    .sort((a, b) => b.winCount - a.winCount || b.winRate - a.winRate || a.name.localeCompare(b.name, "fr"))
    .slice(0, take);
}
