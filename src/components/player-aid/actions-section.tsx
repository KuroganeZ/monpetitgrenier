// Actions possibles : cartes groupées par catégorie. Coût/effet visibles
// sans interaction ; erreur fréquente en ligne d'alerte.

import { AlertTriangle } from "lucide-react";
import type { ActionCategory, GameAction } from "@/lib/validation/player-aid";
import { CategoryBadge } from "./category-badge";

// Ordre d'affichage des catégories (principale d'abord).
const ORDER: ActionCategory[] = [
  "principale",
  "bonus",
  "gratuite",
  "reaction",
  "finDeTour",
];

export function ActionsSection({
  actions,
  expert = false,
}: {
  actions: GameAction[];
  expert?: boolean;
}) {
  if (actions.length === 0) return null;

  const byCategory = ORDER.map((cat) => ({
    cat,
    items: actions.filter((a) => a.category === cat),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {byCategory.map(({ cat, items }) => (
        <div key={cat} className="flex flex-col gap-2">
          {items.map((a, i) => (
            <div key={i} className="rounded-lg bg-card shadow-xs p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{a.name}</span>
                <CategoryBadge category={cat} />
              </div>
              <p className="mt-1 text-sm">{a.effect}</p>
              {!expert ? (
                <>
              <dl className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                {a.cost ? (
                  <div className="flex gap-1">
                    <dt className="font-medium">Coût :</dt>
                    <dd>{a.cost}</dd>
                  </div>
                ) : null}
                {a.prereq ? (
                  <div className="flex gap-1">
                    <dt className="font-medium">Prérequis :</dt>
                    <dd>{a.prereq}</dd>
                  </div>
                ) : null}
                {a.limit ? (
                  <div className="flex gap-1">
                    <dt className="font-medium">Limite :</dt>
                    <dd>{a.limit}</dd>
                  </div>
                ) : null}
              </dl>
              {a.commonMistake ? (
                <p className="mt-2 flex items-start gap-1.5 rounded-md bg-mustard-50 px-2 py-1 text-xs text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200">
                  <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
                  {a.commonMistake}
                </p>
              ) : null}
                </>
              ) : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
