// Lexique / mots-clés : terme → définition (+ exemple). Rendu statique.
// ponytail: filtre/recherche "souhaitable" (PRD) mais non requis → différé
// (le rendre client-side quand une fiche aura beaucoup de termes).

import type { LexiconEntry } from "@/lib/validation/player-aid";

export function LexiconSection({ entries }: { entries: LexiconEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <dl className="flex flex-col divide-y rounded-lg border bg-card">
      {entries.map((e, i) => (
        <div key={i} className="px-3 py-2">
          <dt className="font-medium">{e.term}</dt>
          <dd className="text-sm text-muted-foreground">{e.definition}</dd>
          {e.example ? (
            <dd className="mt-0.5 text-xs italic text-muted-foreground">
              Ex : {e.example}
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
