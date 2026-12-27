// Les fiches d'une catégorie, avec un filtre local en haut.
//
// - Catégorie de profils (`"profils": true`) : une grille de cartes
//   (titre et accroche sur deux lignes au plus), la fiche de synthèse
//   épinglée en tête, les règles communes (fiches sans origine) juste
//   dessous. Ni l'une ni les autres ne comptent parmi les profils : le
//   nombre du filtre et des pastilles est celui de l'en-tête.
//   Dès deux origines (jeu de base, extensions) :
//     • des pastilles filtrent par origine, cumulables entre elles et
//       avec le texte ;
//     • les profils sont rangés en sections par origine (ordre du premier
//       apparu), repliées au départ au-delà de 12 cartes. Pendant un
//       filtre, les sections qui ont des résultats sont ouvertes, les
//       autres disparaissent.
// - Catégorie ordinaire : la liste habituelle.
//
// Le filtre ne touche que ce qui est affiché ici (pas de requête) :
// chaque mot tapé doit se trouver dans le titre, l'accroche ou l'origine,
// sans tenir compte des accents ni de la casse.
//
// Client Component : seuls le texte du filtre, les pastilles actives et
// les sections ouvertes vivent ici ; les fiches arrivent préparées par le
// serveur.

"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { originGroups } from "@/lib/rules-guide/profils";
import { fold } from "@/lib/rules-guide/search";
import { cn } from "@/lib/utils";
import { OffContextPill } from "./guide-off-context";
import { OriginPill } from "./guide-origin";

export type FicheItem = {
  id: string;
  titre: string;
  accroche: string | null;
  origine: string | null;
  href: string;
  /**
   * Hors de la partie réglée dans « Ma partie » : ce qu'il faudrait pour
   * qu'elle s'applique (« seulement en Solo »), ou "" sans raison unique.
   * La fiche reste listée et cliquable, grisée, avec la pastille « Hors
   * partie ». null ou absent : elle s'applique.
   */
  offContext?: string | null;
};

const isOff = (item: FicheItem) => item.offContext != null;

/** Au-delà, une section d'origine est repliée au départ. */
const COLLAPSE_FROM = 13;

function matches(item: FicheItem, tokens: string[]): boolean {
  const haystack = fold(`${item.titre} ${item.accroche ?? ""} ${item.origine ?? ""}`);
  return tokens.every((t) => haystack.includes(t));
}

const originKey = (item: FicheItem) => fold(item.origine?.trim() ?? "");

export function GuideFicheList({
  items,
  layout,
  pinned = null,
  others = [],
  unit = "fiche",
  filter,
}: {
  items: FicheItem[];
  layout: "grid" | "list";
  /** La fiche de synthèse, toujours en tête (catégorie de profils). */
  pinned?: FicheItem | null;
  /** Les règles communes d'une catégorie de profils, sous la synthèse. */
  others?: FicheItem[];
  /** Ce que l'on compte : « profil » ou « fiche ». */
  unit?: "profil" | "fiche";
  /** Afficher le champ de filtre. */
  filter: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  // Sections ouvertes ou fermées à la main (sinon : selon leur taille).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const inputId = useId();

  const origins = layout === "grid" ? originGroups(items) : [];
  const byOrigin = origins.length >= 2;
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  const active = tokens.length > 0 || selected.length > 0;
  const shown = items.filter(
    (item) =>
      (tokens.length === 0 || matches(item, tokens)) &&
      (selected.length === 0 || selected.includes(originKey(item))),
  );
  const total = items.length;
  const units = (n: number) => `${unit}${n > 1 ? "s" : ""}`;

  const toggleOrigin = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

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

      {others.length > 0 ? (
        <ul aria-label="Règles communes" className="flex flex-col divide-y rounded-xl bg-card shadow-paper">
          {others.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex min-h-11 items-center justify-between gap-2 px-4 py-2 text-sm hover:bg-muted"
              >
                <span className="min-w-0 font-medium">{item.titre}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {filter ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="sr-only">
            Filtrer les {units(2)}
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
              placeholder={`Filtrer les ${total} ${units(total)} (nom, pouvoir, extension…)`}
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-xl border bg-card pr-3 pl-9 text-base shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            />
          </div>
          {byOrigin ? (
            <div role="group" aria-label="Filtrer par origine" className="flex flex-wrap gap-1.5">
              <OriginButton pressed={selected.length === 0} onClick={() => setSelected([])}>
                Toutes <Count n={total} />
              </OriginButton>
              {origins.map((o) => {
                const key = fold(o.origine);
                return (
                  <OriginButton key={key} pressed={selected.includes(key)} onClick={() => toggleOrigin(key)}>
                    {o.origine} <Count n={o.count} />
                  </OriginButton>
                );
              })}
            </div>
          ) : null}
          <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
            {active ? `${shown.length} ${units(shown.length)} sur ${total}` : null}
          </p>
        </div>
      ) : null}

      {shown.length === 0 ? (
        <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground shadow-paper">
          {query.trim()
            ? `Aucun${unit === "fiche" ? "e" : ""} ${unit} ne correspond à « ${query.trim()} ».`
            : `Aucun${unit === "fiche" ? "e" : ""} ${unit} pour ces origines.`}
        </p>
      ) : layout === "list" ? (
        <ul aria-label="Fiches" className="flex flex-col divide-y rounded-xl bg-card shadow-paper">
          {shown.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className={cn(
                  "flex min-h-14 items-center justify-between gap-2 px-4 py-2.5",
                  isOff(item) ? "mpg-hors-partie m-1.5 rounded-lg px-3" : "hover:bg-muted",
                )}
              >
                <span className="flex min-w-0 flex-col gap-1">
                  {isOff(item) ? <OffContextPill reason={item.offContext} /> : null}
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{item.titre}</span>
                    <OriginPill origine={item.origine} className={isOff(item) ? "bg-card" : undefined} />
                  </span>
                  {item.accroche ? (
                    <span className={cn("block text-sm", isOff(item) ? "text-foreground" : "text-muted-foreground")}>
                      {item.accroche}
                    </span>
                  ) : null}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : byOrigin ? (
        origins.map((o) => {
          const key = fold(o.origine);
          const cards = shown.filter((item) => originKey(item) === key);
          if (cards.length === 0) return null;
          // Pendant un filtre, tout ce qui reste est ouvert.
          const open = active || (toggled[key] ?? o.count < COLLAPSE_FROM);
          return (
            <OriginSection
              key={key}
              title={o.origine}
              count={cards.length}
              open={open}
              collapsible={!active}
              onToggle={() => setToggled((t) => ({ ...t, [key]: !open }))}
            >
              <CardGrid items={cards} label={`Profils — ${o.origine}`} showOrigin={false} />
            </OriginSection>
          );
        })
      ) : (
        <CardGrid items={shown} label="Fiches" showOrigin />
      )}
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="tabular-nums opacity-70">{n}</span>;
}

function OriginButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 guest-touch:min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        pressed
          ? "border-teal bg-teal text-teal-foreground"
          : "border-teal/30 bg-card text-teal hover:bg-teal/10",
      )}
    >
      {children}
    </button>
  );
}

function OriginSection({
  title,
  count,
  open,
  collapsible,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  collapsible: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const panelId = useId();
  const heading = (
    <>
      <span className="font-heading text-base font-bold">{title}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
    </>
  );
  return (
    <section className="flex flex-col gap-2">
      <h3>
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={onToggle}
            className="flex min-h-10 guest-touch:min-h-11 w-full items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight
              className={cn("size-4 shrink-0 text-muted-foreground transition", open && "rotate-90")}
              aria-hidden
            />
            {heading}
          </button>
        ) : (
          <span className="flex min-h-10 items-center gap-2">{heading}</span>
        )}
      </h3>
      <div id={panelId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

function CardGrid({
  items,
  label,
  showOrigin,
}: {
  items: FicheItem[];
  label: string;
  showOrigin: boolean;
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            className={cn(
              "flex h-full flex-col gap-1.5 rounded-xl p-3.5 transition hover:-translate-y-0.5",
              isOff(item) ? "mpg-hors-partie" : "bg-card shadow-paper hover:bg-muted",
            )}
          >
            {isOff(item) ? <OffContextPill reason={item.offContext} /> : null}
            <span className="line-clamp-2 leading-tight font-semibold">{item.titre}</span>
            {showOrigin ? (
              <OriginPill origine={item.origine} className={cn("w-fit", isOff(item) && "bg-card")} />
            ) : null}
            {item.accroche ? (
              <span className={cn("line-clamp-2 text-sm", isOff(item) ? "text-foreground" : "text-muted-foreground")}>
                {item.accroche}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
