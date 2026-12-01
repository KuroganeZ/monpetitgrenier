// Les ressorts de l'app : les mêmes partout, pour que tout bouge de la
// même façon. Proches des courbes CSS existantes (--ease-spring : vif, un
// léger dépassement).

import type { Transition } from "motion/react";

/** Un élément qui change de place (liste, grille) : vif, sans rebond marqué. */
export const LAYOUT_SPRING: Transition = { type: "spring", stiffness: 520, damping: 42, mass: 0.9 };

/** Un repère qui glisse d'un choix à l'autre. */
export const PILL_SPRING: Transition = { type: "spring", stiffness: 600, damping: 40 };

/** Ce qu'on lâche du doigt et qui revient : un rebond visible. */
export const SNAP_SPRING: Transition = { type: "spring", stiffness: 420, damping: 26 };

/** Une apparition joyeuse (podium, Griotte) : dépassement franc. */
export const POP_SPRING: Transition = { type: "spring", stiffness: 380, damping: 18 };
