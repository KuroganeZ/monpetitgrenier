// Accès serveur aux soirées. Seul module autorisé à toucher Prisma pour Night.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type NightSummary = Prisma.NightGetPayload<{
  include: {
    _count: { select: { nightGames: true } };
    participants: { select: { rsvp: true } };
  };
}>;

/** Lookup léger par shareCode (côté invité). */
export async function getNightByShareCode(shareCode: string) {
  return db.night.findUnique({
    where: { shareCode },
  });
}

export type NightWithDetails = Prisma.NightGetPayload<{
  include: {
    participants: true;
    nightGames: {
      include: {
        game: true;
        votes: { select: { participantId: true } };
      };
    };
  };
}>;

const DETAILS_INCLUDE = {
  participants: { orderBy: { joinedAt: "asc" } },
  nightGames: {
    include: {
      game: true,
      votes: { select: { participantId: true } },
    },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.NightInclude;

/** Vue détaillée d'une soirée pour un invité : participants + jeux proposés. */
export async function getNightForGuest(
  shareCode: string,
): Promise<NightWithDetails | null> {
  return db.night.findUnique({
    where: { shareCode },
    include: DETAILS_INCLUDE,
  });
}

/** Vue détaillée d'une soirée pour le propriétaire (lookup par id). */
export async function getNightForOwner(
  id: string,
): Promise<NightWithDetails | null> {
  return db.night.findUnique({
    where: { id },
    include: DETAILS_INCLUDE,
  });
}

/** Liste les jeux de la bibliothèque qui ne sont PAS encore proposés dans la soirée. */
export async function listGamesNotInNight(nightId: string) {
  return db.game.findMany({
    where: {
      nightGames: { none: { nightId } },
    },
    orderBy: { name: "asc" },
  });
}

/**
 * Propose un jeu pour une soirée. Throw si le jeu est déjà proposé.
 * À appeler depuis une Server Action qui a déjà vérifié l'ownership.
 */
export async function addGameToNight(
  nightId: string,
  gameId: string,
): Promise<{ id: string }> {
  return db.nightGame.create({
    data: { nightId, gameId },
    select: { id: true },
  });
}

/** Retire un jeu proposé d'une soirée (cascade sur les votes). */
export async function removeGameFromNight(nightGameId: string): Promise<void> {
  await db.nightGame.delete({ where: { id: nightGameId } });
}

export async function listNights(): Promise<NightSummary[]> {
  return db.night.findMany({
    orderBy: { date: "asc" },
    include: {
      _count: { select: { nightGames: true } },
      participants: { select: { rsvp: true } },
    },
  });
}

/**
 * Sépare les soirées en deux groupes : à venir (date >= maintenant) et passées,
 * avec les passées triées plus récent → plus ancien.
 */
export function splitNightsByStatus(nights: NightSummary[]) {
  const now = Date.now();
  const upcoming: NightSummary[] = [];
  const past: NightSummary[] = [];

  for (const night of nights) {
    if (night.date.getTime() >= now) {
      upcoming.push(night);
    } else {
      past.push(night);
    }
  }

  // upcoming déjà trié asc par la query ; on retourne past inversé.
  return { upcoming, past: past.reverse() };
}
