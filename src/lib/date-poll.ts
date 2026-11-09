// Logique pure du sondage de date, testée dans date-poll.test.ts.

import type { Rsvp } from "@prisma/client";

/**
 * La présence d'un invité tant que le sondage dure : ce qu'il a répondu de
 * mieux. Oui à au moins une date, il viendra sans doute ; Non partout, il
 * ne viendra pas. Le reste de la page (voter, proposer un jeu) s'en sert
 * comme d'une réponse ordinaire.
 */
export function bestAnswer(answers: Rsvp[]): Rsvp {
  if (answers.includes("YES")) return "YES";
  if (answers.includes("MAYBE")) return "MAYBE";
  return "NO";
}

/** Le décompte d'une date. */
export function tallyAnswers(answers: Rsvp[]): {
  yes: number;
  maybe: number;
  no: number;
} {
  const count = (value: Rsvp) => answers.filter((a) => a === value).length;
  return { yes: count("YES"), maybe: count("MAYBE"), no: count("NO") };
}
