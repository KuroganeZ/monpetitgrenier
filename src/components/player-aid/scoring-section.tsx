// Scoring / fin de partie : conditions de fin, décompte principal, bonus,
// départage.

import {
  hasScoringContent,
  type ScoringBlock,
} from "@/lib/validation/player-aid";

export function ScoringSection({ scoring }: { scoring: ScoringBlock }) {
  if (!hasScoringContent(scoring)) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-card shadow-xs p-3 text-sm">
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
