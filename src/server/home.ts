// Le résumé de la prochaine soirée, posé en haut de la ludothèque.
//
// C'était la première brique d'un tableau de bord d'accueil. L'accueil
// est devenu la ludothèque : les jeux « à tester » y sont calculés
// avec le tri « Les oubliés d'abord », et les compteurs avec la liste des
// jeux déjà chargée. Il ne reste ici que ce que la ludothèque ne sait pas
// déjà : la soirée qui vient.

import "server-only";
import { db } from "@/lib/db";

export type NextNightSummary = {
  id: string;
  title: string;
  date: Date;
  /** Sondage en cours : `date` n'est pas la vraie date de la soirée. */
  datePending: boolean;
  yesCount: number;
  maybeCount: number;
  gameCount: number;
  /** Jeux déjà proposés : on ne les repropose pas depuis la ludothèque. */
  gameIds: string[];
  announced: { id: string; name: string } | null;
  votesByGame: Record<string, number>;
  /** Jeu en tête des votes (null si aucun vote). */
  topGame: { name: string; voteCount: number } | null;
};

/** La prochaine soirée à venir, ou null s'il n'y en a pas. */
export async function getNextNightSummary(): Promise<NextNightSummary | null> {
  const next = await db.night.findFirst({
    where: { date: { gte: new Date() } },
    orderBy: { date: "asc" },
    select: {
      id: true,
      title: true,
      date: true,
      datePending: true,
      chosenProposalId: true,
      participants: { select: { rsvp: true } },
      nightGames: {
        select: {
          id: true,
          gameId: true,
          game: { select: { name: true } },
          _count: { select: { votes: true } },
        },
      },
    },
  });
  if (!next) return null;

  const chosen = next.nightGames.find(g => g.id === next.chosenProposalId);
  const top = [...next.nightGames].sort(
    (a, b) => b._count.votes - a._count.votes,
  )[0];

  return {
    id: next.id,
    announced: chosen && !next.datePending ? { id: chosen.gameId, name: chosen.game.name } : null,
    title: next.title,
    date: next.date,
    datePending: next.datePending,
    yesCount: next.participants.filter((p) => p.rsvp === "YES").length,
    maybeCount: next.participants.filter((p) => p.rsvp === "MAYBE").length,
    gameCount: next.nightGames.length,
    votesByGame: Object.fromEntries(
      next.nightGames.map((ng) => [ng.gameId, ng._count.votes]),
    ),
    gameIds: next.nightGames.map((ng) => ng.gameId),
    topGame:
      top && top._count.votes > 0
        ? { name: top.game.name, voteCount: top._count.votes }
        : null,
  };
}
