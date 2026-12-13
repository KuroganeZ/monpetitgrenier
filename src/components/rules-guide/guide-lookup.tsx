"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ChevronRight } from "lucide-react";
import { shortcuts, type Shortcut } from "@/lib/rules-guide/lookup";

type Props = { base: string; items: Shortcut[]; query: string; gameName?: string; status?: string };

export function GuideLookup({ base, items, query, gameName, status }: Props) {
  const [value, setValue] = useState(query);
  const [editing, setEditing] = useState(false);
  const active = editing && value.trim().length >= 2;
  const hits = active ? shortcuts(items, value) : [];
  return (
    <form action={base} method="get" role="search"
      className="space-y-3 rounded-3xl bg-[#123d35] p-4 text-[#fff9ed] sm:p-6"
      onKeyDown={event => {
        if (event.key === "Escape") {
          setEditing(false);
          event.currentTarget.querySelector("input")?.focus();
        }
      }}>
      {gameName ? (
        <header>
          <p className="text-xs font-bold tracking-widest text-[#ffcd83] uppercase">Guide des règles</p>
          <h1 className="mt-1 font-serif text-3xl leading-tight text-balance">{gameName}</h1>
          <p className="mt-1 text-xs text-white/85">{status}</p>
        </header>
      ) : <label htmlFor="chercher" className="block font-serif text-2xl">Que cherches-tu ?</label>}
      <div className="flex gap-2">
        <input id="chercher" type="search" name="q" value={value}
          aria-label={gameName ? "Rechercher dans le guide" : "Que cherches-tu ?"}
          onChange={event => { setValue(event.target.value); setEditing(true); }}
          placeholder="Action, terme, règle…"
          className="min-w-0 flex-1 rounded-xl bg-[#fff9ed] px-3 text-base text-[#123d35] placeholder:text-[#49655f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcd83]" />
        <button type="submit" aria-label="Chercher"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#ffcd83] px-4 font-semibold text-[#123d35] hover:bg-[#ffda9e] motion-safe:transition-transform motion-safe:active:scale-95">
          <Search aria-hidden className="size-5" /><span className="hidden sm:inline">Chercher</span>
        </button>
      </div>
      {active && (
        <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1">
          <p role="status" className="text-sm text-white/90">
            {hits.length ? "Accès direct" : "Aucun titre trouvé."} La loupe cherche aussi dans le texte.
          </p>
          <ul aria-label="Accès direct" className="mt-1 divide-y divide-white/15">
            {hits.map(hit => (
              <li key={hit.href}>
                <Link href={hit.href} prefetch={false} className="flex min-h-12 items-center gap-2 rounded-lg px-1 py-2 hover:bg-white/10">
                  <span className="flex-1 wrap-anywhere">{hit.title}</span>
                  <span className="text-xs text-[#ffcd83]">{hit.outside ? "Hors partie" : hit.label}</span>
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
