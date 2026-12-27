// Motion (motion.dev) pour toute l'app, posé dans le layout racine.
//
// - LazyMotion : les composants animés sont les « m » légers
//   (motion/react-m), et `strict` refuse un « motion.div » complet posé
//   par mégarde. Les fonctions (domMax) sont chargées D'EMBLÉE, pas en
//   différé : leur arrivée tardive re-rendait toute l'app juste après
//   l'hydratation, et un bloc encore en streaming (Suspense) recevait cette
//   mise à jour avant d'être hydraté — React le rendait alors côté client
//   en laissant la copie du serveur dans la page : contenu en double.
// - MotionConfig reducedMotion="user" : quand l'appareil demande moins
//   d'animations, Motion saute les transformations (déplacements,
//   rebonds) et ne garde que les fondus — comme les animations CSS de
//   l'app, coupées par prefers-reduced-motion (globals.css).
//
// Motion ne sert qu'où le CSS ne suffit pas : suivre le doigt, une liste
// qui se réorganise, une sortie, un repère qui glisse d'un choix à l'autre.

"use client";

import { domMax, LazyMotion, MotionConfig, useReducedMotion } from "motion/react";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={reduce ? { duration: 0, delay: 0 } : undefined}>{children}</MotionConfig>
    </LazyMotion>
  );
}
