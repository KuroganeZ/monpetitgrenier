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

/**
 * La date qui rassemble le plus : le plus de oui, puis le plus de si besoin,
 * puis la plus proche (les dates arrivent triées). null sans aucune réponse
 * positive : mettre une date en avant n'aurait alors aucun sens.
 */
export function bestDateOptionId(
  options: { id: string; answers: Rsvp[] }[],
): string | null {
  let best: { id: string; yes: number; maybe: number } | null = null;
  for (const option of options) {
    const { yes, maybe } = tallyAnswers(option.answers);
    if (yes + maybe === 0) continue;
    if (!best || yes > best.yes || (yes === best.yes && maybe > best.maybe)) {
      best = { id: option.id, yes, maybe };
    }
  }
  return best?.id ?? null;
}
