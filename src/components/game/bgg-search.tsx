// Recherche dans BoardGameGeek + import en un clic.
//
// - Input avec debounce (400ms)
// - Appelle /api/bgg/search?q=...
// - Liste les résultats avec un bouton "Importer"
// - Sur clic : appelle importAction(bggId)
//   - Si déjà importé : toast + bouton pour aller voir le jeu existant
//   - Sinon : toast succès + redirect vers la fiche du nouveau jeu

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type BggSearchResult = {
  bggId: number;
  name: string;
  yearPublished: number | null;
};

type ImportResult =
  | { ok: true; id: string }
  | { ok: false; error: string; existingId?: string };

type Props = {
  importAction: (bggId: number) => Promise<ImportResult>;
};

export function BggSearch({ importAction }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BggSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    setSearchError(null);

    const handle = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch(
          `/api/bgg/search?q=${encodeURIComponent(trimmed)}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        const data = (await res.json()) as { results: BggSearchResult[] };
        setResults(data.results);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchError(
          err instanceof Error ? err.message : "Erreur de recherche",
        );
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(handle);
  }, [query]);

  function handleImport(bggId: number) {
    setImportingId(bggId);
    startTransition(async () => {
      const result = await importAction(bggId);
      setImportingId(null);

      if (!result.ok) {
        if (result.existingId) {
          toast.error(result.error, {
            action: {
              label: "Voir le jeu",
              onClick: () =>
                router.push(`/library/${result.existingId}`),
            },
          });
        } else {
          toast.error(result.error);
        }
        return;
      }

      toast.success("Jeu importé depuis BGG");
      router.push(`/library/${result.id}`);
    });
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Catan, Codenames, Wingspan..."
          className="pl-9"
          autoFocus
        />
        {searching ? (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>

      {query.trim().length > 0 && query.trim().length < 2 ? (
        <p className="text-xs text-muted-foreground">
          Tape au moins 2 caractères.
        </p>
      ) : null}

      {searchError ? (
        <p className="text-sm text-destructive">{searchError}</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="divide-y rounded-lg border bg-card">
          {results.map((r) => (
            <li
              key={r.bggId}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">
                  {r.yearPublished ? `Publié en ${r.yearPublished}` : "Année inconnue"}
                  {" · "}BGG #{r.bggId}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => handleImport(r.bggId)}
                disabled={importingId !== null}
              >
                {importingId === r.bggId ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Plus />
                )}
                {importingId === r.bggId ? "Import..." : "Importer"}
              </Button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 && !searching && !searchError ? (
        <p className="py-6 text-center text-sm italic text-muted-foreground">
          Aucun résultat sur BGG pour « {query.trim()} ».
        </p>
      ) : null}
    </div>
  );
}
