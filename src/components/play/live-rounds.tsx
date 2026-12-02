// « Par manche » : le tableau joueurs × manches d'une partie en cours,
// pour les jeux qui se comptent manche par manche (on additionne à la
// fin de chaque manche plutôt qu'au fil des coups).
//
// Une case montre les points marqués à cette manche-là ; la modifier
// inscrit l'écart au journal (live-score.ts), donc les totaux, la courbe
// et « Annuler » suivent. La manche en cours est celle du tour de jeu ;
// « Manche suivante » la fait avancer.

"use client";

import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { roundCells, roundCount, type ScoreEvent } from "@/lib/live-score";
import { cn } from "@/lib/utils";
import type { TableLine } from "./live-table";

export function LiveRounds({
  lines,
  events,
  currentRound,
  onSetCell,
  onNextRound,
}: {
  lines: TableLine[];
  events: ScoreEvent[];
  currentRound: number;
  /** Une case tapée : la ligne, la manche, et ce qu'elle montrait. */
  onSetCell: (key: string, round: number, shown: number | null, typed: number) => void;
  onNextRound: () => void;
}) {
  const rounds = roundCount(events, currentRound);
  const cells = roundCells(events, lines.map((l) => l.key), rounds);
  const columns = Array.from({ length: rounds }, (_, i) => i + 1);

  return (
    <section aria-label="Points par manche" className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-2xl bg-card shadow-paper">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th scope="col" className="sticky left-0 bg-card px-3 py-2 text-left font-semibold">
                Joueur
              </th>
              {columns.map((r) => (
                <th
                  key={r}
                  scope="col"
                  className={cn(
                    "px-1 py-2 text-center font-semibold tabular-nums",
                    r === currentRound && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100",
                  )}
                >
                  M{r}
                </th>
              ))}
              <th scope="col" className="px-3 py-2 text-right font-heading font-extrabold">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.key} className="border-b last:border-b-0">
                <th scope="row" className="sticky left-0 bg-card px-3 py-1.5 text-left font-medium">
                  <span className="flex items-center gap-2">
                    <PlayerAvatar name={line.name || "?"} size={26} />
                    <span className="max-w-24 truncate">{line.name}</span>
                  </span>
                </th>
                {columns.map((r) => {
                  const shown = cells[line.key]?.[r - 1] ?? null;
                  return (
                    <td
                      key={r}
                      className={cn("px-1 py-1.5", r === currentRound && "bg-mustard-50 dark:bg-mustard-900/20")}
                    >
                      <Input
                        // La clé suit la valeur : une case réécrite ailleurs
                        // (Annuler, total tapé) se remet à jour.
                        key={`${r}-${shown ?? ""}`}
                        inputMode="numeric"
                        enterKeyHint="next"
                        autoComplete="off"
                        defaultValue={shown ?? ""}
                        placeholder="·"
                        aria-label={`Manche ${r}, ${line.name}`}
                        onBlur={(e) => {
                          const raw = e.currentTarget.value.replace(",", ".").trim();
                          const typed = raw === "" ? 0 : Number(raw);
                          if (!Number.isFinite(typed) || typed === (shown ?? 0)) return;
                          onSetCell(line.key, r, shown, Math.round(typed));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className="h-11 w-14 px-1 text-center text-base tabular-nums"
                      />
                    </td>
                  );
                })}
                <td className="px-3 py-1.5 text-right font-heading text-xl font-black tabular-nums">
                  {line.score}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button type="button" variant="outline" className="h-12 self-end" onClick={onNextRound}>
        Manche suivante
        <ChevronRight />
      </Button>
    </section>
  );
}
