// Griotte qu'on peut taquiner : un toucher, elle se trémousse et change
// d'humeur (dans une petite liste choisie pour l'endroit). Un clin d'œil,
// pas une information : l'image reste décorative, le texte à côté dit
// déjà ce qu'il faut savoir.

"use client";

import { useState } from "react";
import { useAnimate, useReducedMotion } from "motion/react";
import { MOTION_SECONDS } from "./timing";
import { Mascot } from "@/components/shared/mascot";
import type { MascotMood } from "@/lib/mascot";

export function TapMascot({
  moods,
  size,
  className,
}: {
  /** La première est l'humeur de départ ; chaque toucher passe à la suivante. */
  moods: [MascotMood, ...MascotMood[]];
  size?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduced = useReducedMotion();

  return (
    <span
      ref={scope}
      aria-hidden
      onClick={() => {
        setIndex((i) => (i + 1) % moods.length);
        if (!reduced) {
          void animate(
            scope.current,
            { rotate: [0, -12, 10, -6, 0], y: [0, -10, 0, -3, 0] },
            { duration: MOTION_SECONDS.confirm, ease: "easeOut" },
          );
        }
      }}
      className={className ?? "inline-flex shrink-0 cursor-pointer select-none"}
    >
      <Mascot mood={moods[index]} size={size} />
    </span>
  );
}
