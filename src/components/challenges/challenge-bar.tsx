// Le remplissage de la barre d'un défi. Il repart de l'avancement vu à
// la dernière visite et rejoint le nouveau d'un ressort, avec un reflet
// qui traverse la barre quand elle a avancé.

"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { rememberCelebrated, rememberProgress, useSeenProgress } from "./challenge-memory";

export function ChallengeBar({
  id,
  progress,
  target,
  done,
}: {
  id: string;
  progress: number;
  target: number;
  done: boolean;
}) {
  const seen = useSeenProgress(id);
  const ratio = (n: number) => Math.round(Math.min(1, target > 0 ? n / target : 0) * 100);
  const pct = ratio(progress);
  const advanced = seen !== null && seen < progress;

  useEffect(() => {
    rememberProgress(id, progress);
    // Les défis ont été vus : les prochains réussis seront fêtés.
    rememberCelebrated(null);
  }, [id, progress]);

  return (
    <div
      className={cn(
        "h-full rounded-full",
        done ? "bg-sapin-500" : "bg-primary",
        advanced && "mpg-bar-grow relative overflow-hidden",
      )}
      style={{ width: `${pct}%`, ...(advanced ? { "--from": `${ratio(seen)}%` } : null) } as React.CSSProperties}
    />
  );
}
