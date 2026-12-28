// La barre d'avancement d'un défi, et son « x / objectif ».
// Sur la page /defis et dans l'encart de l'accueil. La valeur est immédiate.

import { parisYear, type Challenge } from "@/lib/challenges";
import { ChallengeBar } from "./challenge-bar";
import { cn } from "@/lib/utils";

export function ChallengeProgress({
  challenge,
  className,
}: {
  challenge: Challenge;
  className?: string;
}) {
  const { progress, target, done, title } = challenge;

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
        <ChallengeBar id={challenge.yearly ? `${challenge.id}-${parisYear(new Date())}` : challenge.id} title={title} progress={progress} target={target} done={done} />
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {Math.min(progress, target)} / {target}
      </span>
    </div>
  );
}
