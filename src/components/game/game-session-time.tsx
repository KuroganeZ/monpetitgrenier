"use client";

import { useState } from "react";
import { tableTime, type TableGame } from "@/lib/game-table";

type Timing = Pick<TableGame, "durationMin" | "durationMax" | "setupMinutes" | "explainMinutes">;

export function GameSessionTime({ timing }: { timing: Timing }) {
  const [known, setKnown] = useState(false);
  const { minutes, complete } = tableTime(timing, known);
  const missing = [
    timing.durationMax == null && "durée maximale",
    timing.setupMinutes == null && "installation",
    !known && timing.explainMinutes == null && "explication",
  ].filter(Boolean);

  return (
    <section aria-label="Temps à prévoir"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#123d35] px-5 py-4 text-[#fff9ed] sm:px-7">
      <div aria-live="polite">
        <p className="text-xs font-bold tracking-widest text-[#ffcd83] uppercase">Temps à prévoir</p>
        <p key={String(known)} className="animate-fade-up mt-1 font-serif text-2xl font-bold tabular-nums">
          {complete ? `${minutes} min au total` : "Durée à vérifier"}
        </p>
        <p className="mt-1 text-sm text-[#e2f0e9]">
          {complete ? (
            <>{timing.setupMinutes} min pour installer
              {!known && ` · ${timing.explainMinutes} min pour expliquer`}
              {" · "}{timing.durationMax} min pour jouer</>
          ) : <>À préciser · {missing.join(", ")}</>}
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/40 px-3 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-[#ffcd83]" checked={known}
          onChange={event => setKnown(event.target.checked)} />
        Règles connues
      </label>
    </section>
  );
}
