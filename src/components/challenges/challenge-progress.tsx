// La barre d'avancement d'un défi, et son « x / objectif ».
// Sur la page /defis et dans l'encart de l'accueil.

import type { Challenge } from "@/lib/challenges";
import { cn } from "@/lib/utils";

export function ChallengeProgress({
  challenge,
  className,
}: {
  challenge: Challenge;
  className?: string;
}) {
  const { progress, target, done, title } = challenge;
  const pct = Math.round(Math.min(1, target > 0 ? progress / target : 0) * 100);

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(progress, target)}
        aria-label={`Avancement : ${title}`}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            done ? "bg-sapin-500" : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {Math.min(progress, target)} / {target}
      </span>
    </div>
  );
}
