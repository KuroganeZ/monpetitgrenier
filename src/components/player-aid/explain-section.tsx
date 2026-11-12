// La fiche « Expliquer » : de quoi présenter le jeu à la table en quelques
// minutes, dans l'ordre où on le raconte.

import { explainSteps, type PlayerAid } from "@/lib/validation/player-aid";

export function ExplainSection({ aid }: { aid: PlayerAid }) {
  return (
    <ol className="flex flex-col gap-2">
      {explainSteps(aid).map((step, i) => (
        <li key={step.label} className="flex gap-3 rounded-lg bg-muted/50 p-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-mustard-100 text-xs font-semibold text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-200">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{step.label}</p>
            <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">
              {step.text}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
