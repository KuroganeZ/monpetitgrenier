// L'histoire d'une partie en cours : annuler le dernier coup (le doigt a
// glissé, on a compté pour le mauvais joueur), la courbe de l'avance de
// chacun, et le journal des coups, du plus récent au plus ancien.
//
// La courbe trace le score de chacun après chaque coup, dans la couleur
// de son jeton. Le journal se replie : à table, on veut d'abord la courbe.

"use client";

import { History, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlayerLook } from "@/components/player/player-looks";
import { AVATAR_COLORS, avatarColorValue } from "@/lib/player-look";
import { scoreSeries, signed, type ScoreEvent } from "@/lib/live-score";
import type { TableLine } from "./live-table";

/** Le journal ne montre que les derniers coups. */
const SHOWN = 30;
const W = 300;
const H = 90;

export function LiveHistory({
  lines,
  events,
  onUndo,
}: {
  lines: TableLine[];
  events: ScoreEvent[];
  onUndo: () => void;
}) {
  const names = new Map(lines.map((l) => [l.key, l.name || "?"]));
  const last = events.at(-1);
  if (!last) return null;

  const series = scoreSeries(events, Object.fromEntries(lines.map((l) => [l.key, l.score])));
  const all = Object.values(series).flat();
  const min = Math.min(0, ...all);
  const max = Math.max(1, ...all);
  const steps = events.length;
  const point = (v: number, i: number) =>
    `${((i / Math.max(1, steps)) * W).toFixed(1)},${(H - ((v - min) / (max - min)) * H).toFixed(1)}`;

  return (
    <section aria-labelledby="h-histoire" className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="h-histoire" className="flex items-center gap-1.5 font-heading font-bold">
          <History className="size-4" aria-hidden />
          La partie
        </h2>
        <Button type="button" variant="outline" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal break-words" onClick={onUndo}>
          <Undo2 />
          Annuler {signed(last.delta)} {names.get(last.key)}
        </Button>
      </div>

      {steps >= 2 ? (
        <svg
          viewBox={`-4 -4 ${W + 8} ${H + 8}`}
          className="h-24 w-full"
          role="img"
          aria-label="Courbe des scores au fil de la partie"
          preserveAspectRatio="none"
        >
          {lines.map((l, i) => (
            <SeriesLine key={l.key} name={l.name} index={i} points={(series[l.key] ?? []).map(point).join(" ")} />
          ))}
        </svg>
      ) : null}

      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer content-center text-muted-foreground">
          Les coups ({events.length})
        </summary>
        <ol className="mt-1 flex flex-col gap-1">
          {events
            .slice(-SHOWN)
            .reverse()
            .map((e, i) => (
              <li key={events.length - i} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 odd:bg-muted/40">
                <span className="truncate">{names.get(e.key) ?? "?"}</span>
                <span className="shrink-0 text-muted-foreground">
                  <strong className="text-foreground tabular-nums">{signed(e.delta)}</strong> · manche {e.round}
                </span>
              </li>
            ))}
        </ol>
      </details>
    </section>
  );
}

/** Une courbe, dans la couleur du jeton du joueur (une couleur de la palette s'il n'en a pas). */
function SeriesLine({ name, index, points }: { name: string; index: number; points: string }) {
  const look = usePlayerLook(name);
  const color = avatarColorValue(look?.color) ?? AVATAR_COLORS[index % AVATAR_COLORS.length].value;
  // Un liseré d'encre sous la couleur : les jetons sont pastel, la courbe
  // doit rester lisible sur le papier comme sur le fond sombre.
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={points} stroke="#2a211b" strokeWidth={5} vectorEffect="non-scaling-stroke" />
      <polyline points={points} stroke={color} strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </g>
  );
}
