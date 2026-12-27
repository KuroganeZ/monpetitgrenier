"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shortcuts, type Shortcut } from "@/lib/rules-guide/lookup";

type Props = { base: string; items: Shortcut[]; query: string; inPlay?: boolean };

function withReturn(href: string, value: string) {
  const url = new URL(href, "https://guide.local");
  url.searchParams.set("retour", value.trim().slice(0, 100));
  return url.pathname + url.search + url.hash;
}

export function GuideLookup({ base, items, query, inPlay }: Props) {
  const [value, setValue] = useState(query);
  const [editing, setEditing] = useState(false);
  const active = editing && value.trim().length >= 2;
  const hits = active ? shortcuts(items, value) : [];
  return (
    <form action={base} method="get" role="search"
      id="chercher" className="sticky top-0 z-30 flex scroll-mt-2 flex-col gap-2 bg-ground py-1"
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          setEditing(false);
          event.currentTarget.querySelector<HTMLInputElement>('input[type="search"],textarea')?.focus();
        }
      }}>
      {inPlay ? <input type="hidden" name="depuis" value="partie" /> : null}
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input enterKeyHint="search" type="search" name="q" value={value}
            maxLength={100} aria-label="Rechercher dans le guide"
            onChange={event => { setValue(event.target.value); setEditing(true); }}
            placeholder="Une règle, un terme…"
            className="h-12 min-w-0 pl-9 pr-12 text-base [&::-webkit-search-cancel-button]:hidden" />
          <button type="button" aria-label="Effacer la recherche" disabled={!value} onClick={event => {
            setValue(""); setEditing(false);
            event.currentTarget.form?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
          }} className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:invisible focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" aria-hidden /></button>
        </div>
        <Button type="submit" aria-label="Chercher" className="min-h-12 shrink-0 px-3 sm:px-4">Chercher</Button>
      </div>
      {active && (
        <div className="absolute inset-x-0 top-full max-h-[45dvh] overflow-y-auto rounded-xl border bg-card p-3 shadow-paper">
          <p role="status" className="text-sm text-muted-foreground">
            {hits.length ? "Accès direct" : "Aucun titre exact."} Appuie sur Chercher pour consulter les règles.
          </p>
          <ul aria-label="Accès direct" className="mt-1 divide-y divide-border">
            {hits.map(hit => (
              <li key={hit.href}>
                <Link href={withReturn(hit.href, value)} prefetch={false} className="flex min-h-12 items-center gap-2 rounded-lg px-1 py-2 hover:bg-muted">
                  <span className="flex-1 wrap-anywhere">{hit.title}</span>
                  <span className="text-xs text-muted-foreground">{hit.outside ? "Hors partie" : hit.label}</span>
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
