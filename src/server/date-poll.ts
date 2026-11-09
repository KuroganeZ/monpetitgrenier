// Sondage de date d'une soirée : plusieurs dates proposées, les invités
// répondent à chacune, le propriétaire fixe la bonne. SEUL module autorisé à
// toucher Prisma pour le sondage (cf. CLAUDE.md, couches).
//
// Tant que le sondage dure, Night.datePending est vrai et Night.date vaut la
// dernière date proposée : la soirée reste « à venir » tant qu'une date est
// encore possible, sans changer les requêtes qui trient par date.

import "server-only";
import type { Rsvp } from "@prisma/client";
import { db } from "@/lib/db";
import { bestAnswer } from "@/lib/date-poll";
import { setParticipantRsvp } from "@/server/participants";

/** Les dates proposées, de la plus proche à la plus lointaine. Vide = pas de sondage. */
export async function getDatePoll(nightId: string) {
  return db.nightDateOption.findMany({
    where: { nightId },
    orderBy: { date: "asc" },
    select: {
      id: true,
      date: true,
      votes: { select: { participantId: true, answer: true } },
    },
  });
}

export type DatePollOption = Awaited<ReturnType<typeof getDatePoll>>[number];

/**
 * Enregistre la réponse d'un invité à une date, et sa présence provisoire
 * (cf. bestAnswer). false si la date n'existe plus : retirée, ou sondage
 * clos entre-temps.
 */
export async function answerDateOption(input: {
  nightId: string;
  participantId: string;
  optionId: string;
  answer: Rsvp;
}): Promise<boolean> {
  const { nightId, participantId, optionId, answer } = input;
  const option = await db.nightDateOption.findFirst({
    where: { id: optionId, nightId },
    select: { id: true },
  });
  if (!option) return false;

  await db.nightDateVote.upsert({
    where: { optionId_participantId: { optionId, participantId } },
    create: { optionId, participantId, answer },
    update: { answer },
  });

  const votes = await db.nightDateVote.findMany({
    where: { participantId, option: { nightId } },
    select: { answer: true },
  });
  await setParticipantRsvp(
    participantId,
    bestAnswer(votes.map((v) => v.answer)),
  );
  return true;
}

/**
 * Fixe la date : la soirée prend cette date, chaque réponse devient une
 * présence, et le sondage disparaît. Qui n'a pas répondu à cette date-là
 * repart sans présence, et se verra poser la question. Comme pour un RSVP
 * classique, un non efface les votes de jeux. false si la date n'existe plus.
 */
export async function fixNightDate(
  nightId: string,
  optionId: string,
): Promise<boolean> {
  const option = await db.nightDateOption.findFirst({
    where: { id: optionId, nightId },
    select: {
      date: true,
      votes: { select: { participantId: true, answer: true } },
    },
  });
  if (!option) return false;

  const idsFor = (answer: Rsvp) =>
    option.votes.filter((v) => v.answer === answer).map((v) => v.participantId);
  const setPresence = (answer: Rsvp) =>
    db.participant.updateMany({
      where: { id: { in: idsFor(answer) } },
      data: { rsvp: answer },
    });

  await db.$transaction([
    db.night.update({
      where: { id: nightId },
      data: { date: option.date, datePending: false },
    }),
    db.participant.updateMany({
      where: {
        nightId,
        id: { notIn: option.votes.map((v) => v.participantId) },
      },
      data: { rsvp: null },
    }),
    setPresence("YES"),
    setPresence("MAYBE"),
    setPresence("NO"),
    db.vote.deleteMany({ where: { participantId: { in: idsFor("NO") } } }),
    db.nightDateOption.deleteMany({ where: { nightId } }),
  ]);
  return true;
}
