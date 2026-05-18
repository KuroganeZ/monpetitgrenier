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

export type NightForGuest = Prisma.NightGetPayload<{
  include: {
    participants: true;
    nightGames: { include: { game: true } };
  };
}>;

/** Vue détaillée d'une soirée pour un invité : participants + jeux proposés. */
export async function getNightForGuest(
  shareCode: string,
): Promise<NightForGuest | null> {
  return db.night.findUnique({
    where: { shareCode },
    include: {
      participants: { orderBy: { joinedAt: "asc" } },
      nightGames: {
        include: { game: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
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
