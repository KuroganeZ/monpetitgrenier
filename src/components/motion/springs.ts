// Club 57 : courtes transitions bornées pour les changements d'état.
// Garder un ressort physique uniquement pour le retour d'un geste direct.
import type { Transition } from "motion/react";
import { MOTION_SECONDS } from "./timing";

/** Déplacement explicite (pas de réarrangement pendant la recherche). */
export const LAYOUT_SPRING: Transition = { type: "tween", duration: MOTION_SECONDS.panel, ease: [0.2, 0.8, 0.2, 1] };
/** Un repère de sélection qui glisse. */
export const PILL_SPRING: Transition = { type: "tween", duration: MOTION_SECONDS.menu, ease: "easeOut" };
/** Retour tactile à l'origine après un glissé : conserver la physique. */
export const SNAP_SPRING: Transition = { type: "spring", stiffness: 600, damping: 42, mass: 0.8 };
/** Réaction facultative à un succès explicite. */
export const POP_SPRING: Transition = { type: "tween", duration: MOTION_SECONDS.confirm, ease: "easeOut" };
/** Animations explicites qui ne doivent ni retarder ni masquer le feedback. */
export const INSTANT: Transition = { duration: 0, delay: 0 };
