// Un nombre qui défile jusqu'à sa nouvelle valeur (ressort), au lieu de
// changer d'un coup : un total qui monte se voit monter.
//
// Le nombre exact est toujours dans le texte lu par les lecteurs d'écran
// (sr-only) ; la version animée est décorative. Moins d'animations
// demandé : on affiche directement la valeur.

"use client";

import { useEffect } from "react";
import { useReducedMotion, useSpring, useTransform } from "motion/react";
import * as m from "motion/react-m";

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 260, damping: 30 });
  const shown = useTransform(spring, (v) => Math.round(v));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  if (reduce) return <span className={className}>{value}</span>;
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <m.span aria-hidden>{shown}</m.span>
    </span>
  );
}
