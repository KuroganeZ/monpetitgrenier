// Interrupteurs de fonctionnalités — un seul endroit pour masquer un module
// sans supprimer son code ni ses données.

/**
 * L'ancienne « aide de jeu » (PlayerAid : fiche, mode table, éditeur,
 * partage /aide). Masquée depuis le 2026-11-23 au profit du guide des
 * règles. Repasser à `true` réaffiche tout : les aides restent en base.
 */
export const PLAYER_AID_ENABLED: boolean = false;
