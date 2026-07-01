// Ordre du tour : étapes numérotées, détail dépliable via <details> natif
// (pas de JS, fonctionne partout, accessible).

import type { TurnStep } from "@/lib/validation/player-aid";

export function TurnOrderSection({ steps }: { steps: TurnStep[] }) {
  if (steps.length === 0) return null;
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3 rounded-lg border bg-card p-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{step.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{step.summary}</p>
            {step.detail ? (
              <details className="mt-1.5 text-sm">
                <summary className="cursor-pointer text-muted-foreground underline-offset-2 hover:underline">
                  Détail
                </summary>
                <p className="mt-1 leading-relaxed">{step.detail}</p>
              </details>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
