"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GUIDE_RECENTS_KEY, parseGuideRecents, recentAvailableGuides } from "@/lib/guide-recents";

type GuideEntry = {
  href?: string;
  topics?: string[];
  searchHref?: string;
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  updatedAt: string;
};

function key(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readRecentSnapshot() {
  try { return window.localStorage.getItem(GUIDE_RECENTS_KEY) ?? "[]"; }
  catch { return "[]"; }
}

function GuideList({ entries, query="" }: { entries: GuideEntry[]; query?: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {entries.map(game => (
        <li key={game.id} className="min-w-0">
          <Link href={query&&game.searchHref&&!key(game.name).includes(query)?game.searchHref+"&q="+encodeURIComponent(query):game.href ?? `/library/${game.id}/guide`} prefetch={game.href ? false : undefined} className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-2 hover:bg-muted">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg">
              {game.imageUrl || game.thumbnailUrl
                ? <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="64px" fit="contain" />
                : <GamePlaceholder name={game.name} size="sm" className="size-full" />}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block wrap-anywhere">{game.name}</strong>
              <span className="text-sm text-muted-foreground">{query&&game.topics?.some(t=>key(t).includes(query))?game.topics.filter(t=>key(t).includes(query)).slice(0,2).join(" · "):"Guide de règles"}</span>
            </span>
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GuidePicker({ guides, searchTopics=false }: { guides: GuideEntry[]; searchTopics?:boolean }) {
  const [query, setQuery] = useState("");
  const q = key(query.trim());
  const filtered = guides.filter(guide => key(guide.name).includes(q)||(searchTopics&&guide.topics?.some(t=>key(t).includes(q))));
  const snapshot = useSyncExternalStore(subscribe, readRecentSnapshot, () => "[]");
  const consulted = recentAvailableGuides(guides, parseGuideRecents(snapshot));
  const recent = q ? [] : consulted.length > 0 ? consulted : guides.slice(0, 4);
  const recentIds = new Set(recent.map(game => game.id));
  const rest = filtered.filter(game => !recentIds.has(game.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));

  if (!guides.length) return (
    <div className="space-y-2 rounded-xl border bg-card p-6">
      <BookOpen className="size-8 text-primary" aria-hidden />
      <h2 className="font-heading text-xl">Aucun guide disponible</h2>
      <p className="max-w-[70ch] text-muted-foreground">Les guides importés ou préparés depuis tes fiches de jeu apparaîtront ici.</p>
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">Parcourir la ludothèque</Link>
    </div>
  );

  return (
    <div className="space-y-5">
      <label className="flex min-h-12 items-center gap-3 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">{searchTopics?"Rechercher un jeu, une règle ou un terme":"Rechercher un guide"}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={searchTopics?"Rechercher un jeu, une règle ou un terme…":"Rechercher un guide…"}
          className="min-h-11 min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <p className="sr-only" role="status">{filtered.length} guide{filtered.length !== 1 ? "s" : ""}</p>
      {recent.length > 0 && <section className="space-y-3">
        <h2 className="font-heading text-xl">{consulted.length > 0 ? "Récemment consultés" : "Récemment mis à jour"}</h2>
        <GuideList entries={recent} />
      </section>}
      {rest.length > 0 && <section className="space-y-3">
        <h2 className="font-heading text-xl">{q ? "Résultats" : "Autres guides"}</h2>
        <GuideList entries={rest} query={searchTopics?q:""} />
      </section>}
      {filtered.length === 0 && <p className="rounded-xl border bg-card p-4">Aucun guide ne correspond à cette recherche.</p>}
    </div>
  );
}
