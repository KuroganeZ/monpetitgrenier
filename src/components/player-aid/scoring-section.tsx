// Scoring / fin de partie : conditions de fin, décompte principal, bonus,
// départage.

import type { ScoringBlock } from "@/lib/validation/player-aid";

export function ScoringSection({ scoring }: { scoring: ScoringBlock }) {
  const hasContent =
    scoring.endConditions.length > 0 ||
    scoring.main.trim() !== "" ||
    (scoring.bonuses?.length ?? 0) > 0 ||
    Boolean(scoring.tiebreak);
  if (!hasContent) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 text-sm">
      {scoring.endConditions.length > 0 ? (
        <div>
          <p className="font-medium">Fin de partie</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {scoring.endConditions.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {scoring.main.trim() ? (
        <div>
          <p className="font-medium">Décompte</p>
          <p className="mt-0.5 text-muted-foreground">{scoring.main}</p>
        </div>
      ) : null}

      {scoring.bonuses && scoring.bonuses.length > 0 ? (
        <div>
          <p className="font-medium">Bonus / malus</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {scoring.bonuses.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {scoring.tiebreak ? (
        <div>
          <p className="font-medium">Départage</p>
          <p className="mt-0.5 text-muted-foreground">{scoring.tiebreak}</p>
        </div>
      ) : null}
    </div>
  );
}
