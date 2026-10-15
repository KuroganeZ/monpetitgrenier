// FAQ / erreurs fréquentes : accordéon via <details> natif.

import type { FaqEntry } from "@/lib/validation/player-aid";

export function FaqSection({
  entries,
  expert = false,
}: {
  entries: FaqEntry[];
  expert?: boolean;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {entries.map((e, i) => (
        <details
          key={i}
          open={!expert}
          className="rounded-lg bg-card shadow-xs p-3 text-sm"
        >
          <summary className="cursor-pointer font-medium">{e.q}</summary>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">{e.a}</p>
        </details>
      ))}
    </div>
  );
}
