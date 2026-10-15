// Lexique / mots-clés : terme → définition (+ exemple). Filtre de recherche
// affiché seulement quand la liste est longue (> 5 termes), sinon inutile.

"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { LexiconEntry } from "@/lib/validation/player-aid";

export function LexiconSection({
  entries,
  expert = false,
}: {
  entries: LexiconEntry[];
  expert?: boolean;
}) {
  const [query, setQuery] = useState("");
  const showFilter = entries.length > 5;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.term.toLowerCase().includes(q) ||
        e.definition.toLowerCase().includes(q),
    );
  }, [entries, query]);

  if (entries.length === 0) return null;

  return (
    <div className="space-y-2">
      {showFilter ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer un terme…"
            aria-label="Filtrer le lexique"
            className="pl-8"
          />
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <p className="rounded-lg bg-card shadow-xs px-3 py-2 text-sm text-muted-foreground">
          Aucun terme ne correspond.
        </p>
      ) : (
        <dl className="flex flex-col divide-y rounded-lg bg-card shadow-xs">
          {filtered.map((e, i) => (
            <div key={i} className="px-3 py-2">
              <dt className="font-medium">{e.term}</dt>
              <dd className="text-sm text-muted-foreground">{e.definition}</dd>
              {!expert && e.example ? (
                <dd className="mt-0.5 text-xs italic text-muted-foreground">
                  Ex : {e.example}
                </dd>
              ) : null}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
