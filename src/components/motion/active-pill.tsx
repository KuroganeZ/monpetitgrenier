// Le fond qui marque le choix actif, et qui GLISSE d'un choix à l'autre
// au lieu de clignoter (layoutId : Motion relie l'ancien fond au nouveau).
//
// À poser dans l'élément actif seulement, qui doit être `relative isolate`
// (le fond se met dessous, en -z-10). Un même `id` par groupe de choix :
// deux groupes à l'écran glissent chacun de leur côté.
//
// Marche aussi d'une page à l'autre (navigation du guide) : React remplace
// l'ancien fond par le nouveau dans le même rendu, Motion fait le trajet.

"use client";

import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { INSTANT, PILL_SPRING } from "./springs";

export function ActivePill({ id, className }: { id: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <m.span
      aria-hidden
      layoutId={reduce ? undefined : id}
      transition={reduce ? INSTANT : PILL_SPRING}
      className={cn("absolute inset-0 -z-10 rounded-lg", className)}
    />
  );
}
