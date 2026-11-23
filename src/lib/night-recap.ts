// Le bilan d'une soirée — logique pure.
//
// Après une soirée, le journal ne se remplit que si l'organisateur coche
// les jeux joués et désigne les gagnants. L'audit a montré que ça ne se
// faisait presque jamais (2 jeux cochés sur 21 proposés) : rien ne le
// rappelait, et il fallait ouvrir chaque jeu. L'écran « Bilan de la
// soirée » fait tout en une fois ; ce module dit quand le proposer.

import { isNightOver } from "@/lib/night-window";

/** Au-delà, on ne relance plus sur l'accueil : le souvenir est trop loin. */
export const RECAP_REMINDER_DAYS = 14;

const DAY_MS = 86_400_000;

export type RecapCandidate = {
  date: Date;
  datePending: boolean;
  recapClosedAt: Date | null;
  /** Au moins un jeu déjà coché « joué » : le bilan est commencé. */
  anyPlayed: boolean;
};

/**
 * Le bilan reste à faire : soirée terminée, date fixée, bilan jamais
 * validé et aucun jeu coché. Sert au bouton de la page de la soirée.
 */
export function needsRecap(night: RecapCandidate, now: Date): boolean {
  return (
    !night.datePending &&
    night.recapClosedAt == null &&
    !night.anyPlayed &&
    isNightOver(night.date, now)
  );
}

/**
 * Le bilan reste à faire ET la soirée est assez récente pour qu'on le
 * rappelle sur l'accueil (les vieilles soirées ne relancent pas).
 */
export function shouldRemindRecap(night: RecapCandidate, now: Date): boolean {
  return (
    needsRecap(night, now) &&
    now.getTime() - night.date.getTime() <= RECAP_REMINDER_DAYS * DAY_MS
  );
}
