"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { JOURNAL_FILTERS, journalScope } from "@/lib/play-journal";
import {
  createLibrarySearch, editLibrarySearch, librarySearchTarget, reconcileLibrarySearch,
  restoreLibrarySearch, submitLibrarySearch,
} from "@/lib/library-search";
import { cn } from "@/lib/utils";

export function JournalFilters({ query }: { query: string }) {
  const router = useRouter();
  const url = useSearchParams().toString();
  const [paramsState, setParamsState] = useState(() => createLibrarySearch(url));
  const params = reconcileLibrarySearch(paramsState, url);
  if (params !== paramsState) setParamsState(params);
  const requested = librarySearchTarget(params);
  const [searchState, setSearchState] = useState(() => createLibrarySearch(query));
  const search = reconcileLibrarySearch(searchState, query);
  if (search !== searchState) setSearchState(search);
  const q = search.draft;
  const searchTarget = librarySearchTarget(search);

  // Identique à la recherche stabilisée du catalogue : les confirmations
  // intermédiaires ne remplacent jamais la frappe et les filtres prennent
  // la dernière query demandée. Aucun remount du champ.
  const submit = useCallback((value: string, filter?: string, reset = false) => {
    const next = new URLSearchParams(requested);
    if (filter !== undefined || reset) {
      next.delete("jeu");
      if (filter) next.set("filtre", filter);
      else next.delete("filtre");
    }
    const normalized = value; // pas de trim de la saisie en cours
    if (normalized) next.set("q", normalized);
    else next.delete("q");
    next.delete("page");
    next.delete("partie");
    const qs = next.toString();
    setParamsState(state => submitLibrarySearch(state, qs));
    setSearchState(state => submitLibrarySearch(state, normalized));
    router.replace(qs ? "/history?" + qs : "/history", { scroll: false });
  }, [requested, router]);

  useEffect(() => {
    if (q === searchTarget) return;
    const timer = setTimeout(() => submit(q), 300);
    return () => clearTimeout(timer);
  }, [q, searchTarget, submit]);

  useEffect(() => {
    const restore = () => {
      const current = new URLSearchParams(window.location.search);
      setParamsState(state => restoreLibrarySearch(state, current.toString()));
      setSearchState(state => restoreLibrarySearch(state, current.get("q") ?? ""));
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const active = new URLSearchParams(requested);
  return (
    <div className="space-y-3">
      <form action="/history" method="get" className="flex gap-2"
        onSubmit={e => { e.preventDefault(); submit(q); }}>
        {!!active.get("filtre") && <input type="hidden" name="filtre" value={active.get("filtre")!} />}
        {!!active.get("jeu") && <input type="hidden" name="jeu" value={active.get("jeu")!} />}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" name="q" aria-label="Rechercher une partie" value={q}
            placeholder="Rechercher jeu, joueur, soirée…"
            onChange={e => setSearchState(state => editLibrarySearch(state, e.target.value))}
            className="min-h-11 w-full rounded-lg border border-field bg-card py-2 pr-3 pl-9 text-base placeholder:text-muted-foreground" />
        </div>
        <button type="submit" className="min-h-11 rounded-lg border border-field bg-card px-3 text-sm font-semibold hover:bg-muted"
          aria-label="Rechercher">Chercher</button>
      </form>
      <div role="group" aria-label="Filtrer les parties" className="flex flex-wrap gap-2">
        {JOURNAL_FILTERS.map(([id, label]) => (
          <button type="button" key={id}
            aria-pressed={!active.get("jeu") && journalScope(active.get("filtre")) === id}
            onClick={() => submit(q, id)}
            className="min-h-11 rounded-lg border bg-card px-3 py-2 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary hover:bg-muted">{label}</button>
        ))}
        {(q || active.get("filtre") || active.get("jeu")) && (
          <button type="button" onClick={() => { setSearchState(s => editLibrarySearch(s, "")); submit("", "", true); }}
            className={cn("inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-muted")}>
            <X className="size-4" aria-hidden /> Effacer les filtres
          </button>
        )}
      </div>
    </div>
  );
}
