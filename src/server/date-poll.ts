// Sondage de date d'une soirée : plusieurs dates proposées, les invités
// répondent à chacune, le propriétaire fixe la bonne. SEUL module autorisé à
// toucher Prisma pour le sondage (cf. CLAUDE.md, couches).
//
// Tant que le sondage dure, Night.datePending est vrai et Night.date vaut la
// dernière date proposée : la soirée reste « à venir » tant qu'une date est
// encore possible, sans changer les requêtes qui trient par date.

import "server-only";
import { db } from "@/lib/db";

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
