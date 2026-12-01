// Les fonctions d'animation de Motion (gestes, glisser, animations de mise
// en page), chargées à part : la page s'affiche d'abord, ce morceau arrive
// ensuite (motion-provider.tsx). domMax plutôt que domAnimation : il ajoute
// le glisser (drag) et les animations de mise en page (layout, layoutId).

import { domMax } from "motion/react";

export default domMax;
