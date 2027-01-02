"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GUIDE_RECENTS_KEY, parseGuideRecents, recentAvailableGuides } from "@/lib/guide-recents";

type GuideEntry = {
  href?: string;
  matches?: string[];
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
          <Link href={query&&game.searchHref&&!key(game.name).includes(key(query))?game.searchHref+(game.searchHref.includes("?")?"&":"?")+"q="+encodeURIComponent(query):game.href ?? `/library/${game.id}/guide`} prefetch={game.href ? false : undefined} className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-2 hover:bg-muted">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg">
              {game.imageUrl || game.thumbnailUrl
                ? <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="64px" fit="contain" />
                : <GamePlaceholder name={game.name} size="sm" className="size-full" />}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block wrap-anywhere">{game.name}</strong>
              <span className="text-sm text-muted-foreground">{query&&game.matches?.length?game.matches.slice(0,2).join(" · "):"Guide de règles"}</span>
            </span>
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GuidePicker({ guides, searchTopics=false, guestBase, initialQuery="", guestMode }: { guides: GuideEntry[]; searchTopics?:boolean; guestBase?:string; initialQuery?:string; guestMode?:string|null }) {
  // Guest queries are server-filtered against the R56 projection. No call to
  // the owner search API or reading/writing owner recents on this device.
  const [query, setQuery] = useState(initialQuery);
  const raw=query.trim().slice(0,100);
  const q = key(raw);
  const [results,setResults]=useState<{query:string;items:Record<string,string[]>;failed?:boolean}>({query:"",items:{}});
  useEffect(()=>{
    if(guestBase||!searchTopics||raw.length<2)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch("/api/griotte/unified-search",{method:"POST",cache:"no-store",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:raw}),signal:controller.signal});
        if(!r.ok)throw Error();
        const data=await r.json() as {items:{gameId:string;titles:string[]}[]};
        if(!controller.signal.aborted)setResults({query:raw,items:Object.fromEntries(data.items.map(x=>[x.gameId,x.titles]))});
      }catch{if(!controller.signal.aborted)setResults({query:raw,items:{},failed:true});}
    },350);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[raw,searchTopics,guestBase]);
  const searching=!guestBase&&searchTopics&&raw.length>=2&&results.query!==raw;
  const matches=!guestBase&&searchTopics&&results.query===raw?results.items:{};
  const filtered = guestBase ? guides : guides.filter(guide => key(guide.name).includes(q)||!!matches[guide.id]).map(g=>({...g,matches:matches[g.id]}));
  const snapshot = useSyncExternalStore(subscribe, guestBase?()=> "[]":readRecentSnapshot, () => "[]");
  const consulted = recentAvailableGuides(guides, parseGuideRecents(snapshot));
  const recent = (guestBase?initialQuery:q) ? [] : consulted.length > 0 ? consulted : guestBase ? [...guides].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,4) : guides.slice(0, 4);
  const recentIds = new Set(recent.map(game => game.id));
  const rest = filtered.filter(game => !recentIds.has(game.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));

  if (!guides.length && !guestBase) return (
    <div className="space-y-2 rounded-xl border bg-card p-6">
      <BookOpen className="size-8 text-primary" aria-hidden />
      <h2 className="font-heading text-xl">Aucun guide disponible</h2>
      <p className="max-w-[70ch] text-muted-foreground">Les guides importés ou préparés depuis tes fiches de jeu apparaîtront ici.</p>
      <Link href={guestBase??"/"} prefetch={guestBase?false:undefined} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">Parcourir la ludothèque</Link>
    </div>
  );

  return (
    <div className="space-y-5">
      {guestBase ? <form method="get" action={guestBase + "/griotte"} role="search" className="flex items-center gap-2">
        {guestMode&&<input type="hidden" name="mode" value={guestMode}/>}
        <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden/><span className="sr-only">Rechercher un jeu, une règle ou un terme</span>
          <input type="search" name="q" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)} aria-label="Rechercher un jeu, une règle ou un terme" placeholder="Jeu, règle ou terme…" className="min-h-11 min-w-0 flex-1 bg-transparent outline-none"/>
        </label><button type="submit" className="min-h-12 rounded-lg bg-primary px-3 font-semibold text-primary-foreground">Chercher</button>
      </form> : <label className="flex min-h-12 items-center gap-3 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">{searchTopics?"Rechercher un jeu, une règle ou un terme":"Rechercher un guide"}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={searchTopics?100:undefined} placeholder={searchTopics?"Rechercher un jeu, une règle ou un terme…":"Rechercher un guide…"}
          className="min-h-11 min-w-0 flex-1 bg-transparent outline-none" />
      </label>}
      <p className="sr-only" role="status">{searching?"Recherche dans les guides…":`${filtered.length} guide${filtered.length!==1?"s":""}`}</p>
      {searching&&<p className="text-sm text-muted-foreground">Recherche dans les guides…</p>}
      {!guestBase&&searchTopics&&raw.length>=2&&results.query===raw&&results.failed&&<p role="alert" className="text-sm text-muted-foreground">Recherche de règles indisponible. Les noms de jeu restent accessibles.</p>}
      {recent.length > 0 && <section className="space-y-3">
        <h2 className="font-heading text-xl">{consulted.length > 0 ? "Récemment consultés" : "Récemment mis à jour"}</h2>
        <GuideList entries={recent} />
      </section>}
      {rest.length > 0 && <section className="space-y-3">
        <h2 className="font-heading text-xl">{(guestBase?initialQuery:q) ? "Résultats" : "Autres guides"}</h2>
        <GuideList entries={rest} query={guestBase?initialQuery:searchTopics?raw:""} />
      </section>}
      {filtered.length === 0 && !searching && <p className="rounded-xl border bg-card p-4">Aucun guide ne correspond à cette recherche.</p>}
    </div>
  );
}
