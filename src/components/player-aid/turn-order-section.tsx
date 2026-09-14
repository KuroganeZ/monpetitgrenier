// Ordre du tour : étapes numérotées. Mode débutant → détail visible
// (pédagogique) ; mode expert → détail masqué (compact).

import type { TurnStep } from "@/lib/validation/player-aid";

export function TurnOrderSection({
  steps,
  expert = false,
}: {
  steps: TurnStep[];
  expert?: boolean;
}) {
  if (steps.length === 0) return null;
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3 rounded-lg bg-card shadow-xs p-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{step.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{step.summary}</p>
            {!expert && step.detail ? (
              <p className="mt-1.5 text-sm leading-relaxed">{step.detail}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
