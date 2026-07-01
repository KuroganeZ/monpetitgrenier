// FAQ / erreurs fréquentes : accordéon via <details> natif.

import type { FaqEntry } from "@/lib/validation/player-aid";

export function FaqSection({ entries }: { entries: FaqEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {entries.map((e, i) => (
        <details key={i} className="rounded-lg border bg-card p-3 text-sm">
          <summary className="cursor-pointer font-medium">{e.q}</summary>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">{e.a}</p>
        </details>
      ))}
    </div>
  );
}
