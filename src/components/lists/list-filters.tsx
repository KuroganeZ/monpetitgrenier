"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { type ListKey, listFilterHref } from "@/lib/lists";
import {
  createLibrarySearch, editLibrarySearch, librarySearchTarget, reconcileLibrarySearch,
  restoreLibrarySearch, submitLibrarySearch,
} from "@/lib/library-search";

/** Le champ reste monté pendant les réponses serveur, comme dans le catalogue. */
export function ListFilters({ active, query, overdue }: { active: ListKey; query: string; overdue: boolean }) {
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
  const pendingOverdue = active === "prets" && new URLSearchParams(requested).get("retard") === "1";

  const submit = useCallback((value: string, late = pendingOverdue) => {
    const href = listFilterHref(active, value, late);
    const qs = href.split("?")[1] ?? "";
    setParamsState(state => submitLibrarySearch(state, qs));
    setSearchState(state => submitLibrarySearch(state, value));
    router.replace(href, { scroll: false });
  }, [active, pendingOverdue, router, setSearchState, setParamsState]);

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

  return (
    <div className="space-y-3">
      <form action="/listes" method="get" className="flex gap-2" onSubmit={e => { e.preventDefault(); submit(q); }}>
        <input type="hidden" name="liste" value={active} />
        {pendingOverdue && <input type="hidden" name="retard" value="1" />}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" name="q" aria-label="Rechercher dans la liste" value={q}
            onChange={e => setSearchState(state => editLibrarySearch(state, e.target.value))}
            placeholder={active === "prets" ? "Jeu ou emprunteur" : active === "extensions" ? "Jeu ou extension" : "Nom du jeu"}
            className="min-h-11 w-full rounded-lg border border-field bg-card py-2 pr-3 pl-9 text-base placeholder:text-muted-foreground" />
        </div>
        <button type="submit" className="min-h-11 rounded-lg border border-field bg-card px-3 text-sm font-semibold hover:bg-muted">Chercher</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {active === "prets" && <div role="group" aria-label="Filtrer les prêts" className="flex flex-wrap gap-2">
          {([[false, "Tous les prêts"], [true, "Plus de 30 jours"]] as const).map(([value,label]) => (
            <button type="button" key={String(value)} aria-pressed={pendingOverdue === value} onClick={() => submit(q, Boolean(value))}
              className="min-h-11 rounded-lg border bg-card px-3 py-2 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary hover:bg-muted">{label}</button>
          ))}
        </div>}
        {(q || overdue || pendingOverdue) && <button type="button" onClick={() => { setSearchState(s => editLibrarySearch(s,"")); submit("",false); }}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-muted"><X className="size-4" aria-hidden /> Effacer les filtres</button>}
      </div>
    </div>
  );
}
