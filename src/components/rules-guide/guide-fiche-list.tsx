// Les fiches d'une catégorie, avec un filtre local en haut.
//
// - Catégorie de profils (`"profils": true`) : une grille de cartes
//   (titre, accroche, origine), la fiche de synthèse épinglée en tête et
//   hors du filtre. Une colonne au téléphone, deux puis trois au-delà.
// - Catégorie ordinaire : la liste habituelle.
//
// Le filtre ne touche que ce qui est affiché ici (pas de requête) :
// chaque mot tapé doit se trouver dans le titre, l'accroche ou l'origine,
// sans tenir compte des accents ni de la casse. Aucune limite de nombre
// de fiches.
//
// Client Component : seul le texte du filtre vit ici ; les fiches
// arrivent préparées par le serveur.

"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { fold } from "@/lib/rules-guide/search";
import { OriginPill } from "./guide-origin";

export type FicheItem = {
  id: string;
  titre: string;
  accroche: string | null;
  origine: string | null;
  href: string;
};

function matches(item: FicheItem, tokens: string[]): boolean {
  const haystack = fold(`${item.titre} ${item.accroche ?? ""} ${item.origine ?? ""}`);
  return tokens.every((t) => haystack.includes(t));
}

export function GuideFicheList({
  items,
  layout,
  pinned = null,
  filter,
}: {
  items: FicheItem[];
  layout: "grid" | "list";
  /** La fiche de synthèse, toujours en tête (catégorie de profils). */
  pinned?: FicheItem | null;
  /** Afficher le champ de filtre. */
  filter: boolean;
}) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  const shown = tokens.length ? items.filter((item) => matches(item, tokens)) : items;
  const total = items.length;

  return (
    <div className="flex flex-col gap-3">
      {pinned ? (
        <Link
          href={pinned.href}
          className="flex items-center gap-3 rounded-2xl border-2 border-ink/80 bg-card p-4 shadow-box transition hover:bg-muted dark:border-mustard-500/60"
        >
          <span className="min-w-0 flex-1">
            <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Synthèse</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-heading text-lg leading-tight font-extrabold">{pinned.titre}</span>
              <OriginPill origine={pinned.origine} />
            </span>
            {pinned.accroche ? (
              <span className="mt-0.5 block text-sm text-muted-foreground">{pinned.accroche}</span>
            ) : null}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}

      {filter ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="sr-only">
            Filtrer les fiches
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filtrer les ${total} fiches (nom, pouvoir, extension…)`}
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-xl border bg-card pr-3 pl-9 text-base shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            />
          </div>
          <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
            {tokens.length ? `${shown.length} fiche${shown.length > 1 ? "s" : ""} sur ${total}` : null}
          </p>
        </div>
      ) : null}

      {shown.length === 0 ? (
        <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground shadow-paper">
          Aucune fiche ne correspond à « {query.trim()} ».
        </p>
      ) : layout === "grid" ? (
        <ul aria-label="Fiches" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex h-full flex-col gap-1.5 rounded-xl bg-card p-3.5 shadow-paper transition hover:-translate-y-0.5 hover:bg-muted"
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold leading-tight">{item.titre}</span>
                  <OriginPill origine={item.origine} />
                </span>
                {item.accroche ? (
                  <span className="line-clamp-3 text-sm text-muted-foreground">{item.accroche}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul aria-label="Fiches" className="flex flex-col divide-y rounded-xl bg-card shadow-paper">
          {shown.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex min-h-14 items-center justify-between gap-2 px-4 py-2.5 hover:bg-muted"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{item.titre}</span>
                    <OriginPill origine={item.origine} />
                  </span>
                  {item.accroche ? (
                    <span className="block text-sm text-muted-foreground">{item.accroche}</span>
                  ) : null}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
