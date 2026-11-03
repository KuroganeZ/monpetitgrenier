// Fenêtre de vie d'une soirée — logique pure.
//
// `Night.date` est l'heure de DÉBUT, pas une borne de fin. Confondre les
// deux a un effet précis et grave : à 20h01 pour une soirée créée à 20h00,
// les invités perdaient le vote, le RSVP, la proposition de jeu et même la
// possibilité de rejoindre — au moment exact où ils arrivaient autour de
// la table. La page invité s'éteignait quand elle devait servir.
//
// D'où deux notions, volontairement séparées, qui ne basculent pas au même
// instant et ne servent pas les mêmes gens :
//
//   hasNightStarted  → la soirée a commencé. C'est le signal du CÔTÉ
//                      PROPRIÉTAIRE : "Marquer joué" et "Noter la partie"
//                      n'ont aucun sens avant, tout leur sens pendant.
//
//   isNightOver      → la soirée est finie. C'est le signal du CÔTÉ
//                      INVITÉ : tant qu'elle n'est pas finie, on vote, on
//                      répond, on propose, on rejoint même en retard.
//
// Entre les deux, il y a la soirée elle-même. C'est la seule zone où
// l'application a une raison d'exister, et c'était précisément celle
// qu'aucun booléen ne représentait.

/**
 * Durée pendant laquelle une soirée reste "en cours" après son heure de
 * début. Huit heures : une soirée qui commence à 20h reste ouverte
 * jusqu'à 4h du matin, ce qui couvre large sans jamais rouvrir la soirée
 * de la veille au réveil.
 *
 * Volontairement une constante et pas un champ en base : personne n'a
 * demandé à régler ça soirée par soirée, et un champ de plus dans le
 * formulaire coûterait plus cher que le problème qu'il résout.
 */
export const NIGHT_DURATION_MS = 8 * 60 * 60 * 1000;

/**
 * Vrai si la soirée a commencé (heure de début atteinte ou dépassée).
 *
 * Côté propriétaire : débloque la saisie de ce qui s'est passé. Reste vrai
 * pour toujours ensuite — une soirée d'il y a trois mois a bien commencé.
 */
export function hasNightStarted(date: Date, now: Date): boolean {
  return date.getTime() <= now.getTime();
}

/**
 * Vrai si la soirée est terminée (début + NIGHT_DURATION_MS dépassé).
 *
 * Côté invité : c'est ça, et pas `date < now`, qui doit fermer le vote,
 * le RSVP, les propositions et l'inscription. Un retardataire de 21h30
 * pour une soirée de 20h peut toujours rejoindre et voter.
 */
export function isNightOver(date: Date, now: Date): boolean {
  return date.getTime() + NIGHT_DURATION_MS <= now.getTime();
}

/**
 * Vrai si la soirée est en cours : commencée, pas encore terminée.
 *
 * Utile pour tout ce qui n'a de sens que pendant — aujourd'hui rien, mais
 * c'est la question que poseront le récap live et le "jeu en tête".
 */
export function isNightInProgress(date: Date, now: Date): boolean {
  return hasNightStarted(date, now) && !isNightOver(date, now);
}

/** Une soirée « proche » : dans les SOON_DAYS jours à venir. */
export const SOON_DAYS = 7;

/**
 * Vrai si la soirée commence dans les SOON_DAYS jours (ou a déjà
 * commencé). Sert au billet de la ludothèque : une soirée lointaine a sa
 * place sur la page Soirées, pas au-dessus des jeux.
 */
export function isNightSoon(date: Date, now: Date): boolean {
  return date.getTime() - now.getTime() <= SOON_DAYS * 86_400_000;
}
