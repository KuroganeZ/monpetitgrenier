// Paramètres → Fréquentation : les sections les plus ouvertes ces derniers
// jours, et celles qui dorment. Pour décider quoi garder, comme on l'a
// fait pour la wishlist et l'aide de jeu.
//
// Server Component : une liste et des barres, rien d'interactif.

import type { SectionVisitStat } from "@/server/visits";
import { formatSinceShort } from "@/lib/format-date";
import { cn } from "@/lib/utils";

export function SectionVisits({
  stats,
  now,
}: {
  stats: SectionVisitStat[];
  now: Date;
}) {
  const max = Math.max(1, ...stats.map((s) => s.count));

  return (
    <ul className="space-y-2 text-sm">
      {stats.map((s) => (
        <li key={s.key} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className={cn(s.count === 0 && "text-muted-foreground")}>
              {s.label}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {s.count > 0
                ? `${s.count} visite${s.count > 1 ? "s" : ""} · ${s.days} jour${s.days > 1 ? "s" : ""}`
                : s.lastDay
                  ? `dernière fois il y a ${formatSinceShort(s.lastDay, now)}`
                  : "jamais ouverte"}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-muted" aria-hidden>
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(s.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
