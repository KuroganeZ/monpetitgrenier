"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { tableTime, type TableGame } from "@/lib/game-table";

type Timing = Pick<TableGame, "durationMin" | "durationMax" | "setupMinutes" | "explainMinutes">;

/** Estimation locale : cocher n'enregistre rien et exclut seulement l'explication. */
export function GameSessionTime({ timing, compact = false }: { timing: Timing; compact?: boolean }) {
  const [known, setKnown] = useState(false);
  const { minutes, complete } = tableTime(timing, known);
  const missing = [
    timing.durationMax == null && "durée maximale",
    timing.setupMinutes == null && "installation",
    !known && timing.explainMinutes == null && "explication",
  ].filter(Boolean);

  return (
    <section aria-label="Temps à prévoir"
      className={cn("flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2",
        compact ? "border-t border-paper-tint pt-3 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-3" : "mt-4 border-t border-paper-tint pt-4")}>
      <div aria-live="polite" className="min-w-0 flex-1 basis-36">
        <p className="text-[11px] font-bold tracking-wider text-paper-muted uppercase">Temps à prévoir</p>
        <p className="mt-1 text-[15px] font-semibold tabular-nums">
          {complete ? `${minutes} min au total (max.)` : "Durée à vérifier"}
        </p>
        {!complete && (
          <p className="mt-1 text-xs leading-relaxed text-paper-muted">
            À préciser : {missing.join(", ")}
          </p>
        )}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-paper-edge px-3 text-sm font-medium hover:bg-paper-tint">
        <input type="checkbox" className="size-4 accent-paper-accent focus-visible:outline-2 focus-visible:outline-offset-2"
          checked={known} onChange={event => setKnown(event.target.checked)} />
        Règles connues
      </label>
    </section>
  );
}
