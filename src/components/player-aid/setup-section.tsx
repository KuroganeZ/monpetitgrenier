// Setup / mise en place : étapes ordonnées, avec variante par nombre de
// joueurs si renseignée.

import { Users } from "lucide-react";
import type { SetupStep } from "@/lib/validation/player-aid";

export function SetupSection({
  steps,
  expert = false,
}: {
  steps: SetupStep[];
  expert?: boolean;
}) {
  if (steps.length === 0) return null;
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3 rounded-lg bg-card shadow-xs p-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{step.title}</p>
            {!expert && step.detail ? (
              <p className="mt-0.5 text-sm text-muted-foreground">{step.detail}</p>
            ) : null}
            {!expert && step.perPlayerCount ? (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                <Users className="size-3" aria-hidden />
                {step.perPlayerCount}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
