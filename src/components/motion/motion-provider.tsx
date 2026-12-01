// Motion (motion.dev) pour toute l'app, posé dans le layout racine.
//
// - LazyMotion : les composants animés sont les « m » légers
//   (motion/react-m) ; les fonctions d'animation se chargent après
//   l'affichage (motion-features.ts). `strict` refuse un « motion.div »
//   complet qui alourdirait la page par mégarde.
// - MotionConfig reducedMotion="user" : quand l'appareil demande moins
//   d'animations, Motion saute les transformations (déplacements,
//   rebonds) et ne garde que les fondus — comme les animations CSS de
//   l'app, coupées par prefers-reduced-motion (globals.css).
//
// Motion ne sert qu'où le CSS ne suffit pas : suivre le doigt, une liste
// qui se réorganise, une sortie, un repère qui glisse d'un choix à l'autre.

"use client";

import { LazyMotion, MotionConfig } from "motion/react";

const loadFeatures = () => import("./motion-features").then((m) => m.default);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
