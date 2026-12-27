// Les soirées restent des rendez-vous : une action de création, un filtre
// de période et des billets compacts. Le programme ne devient pas un résultat.
import Link from "next/link";
import { ArrowLeft, PartyPopper, Plus, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { NightCard } from "@/components/night/night-card";
import { listNights, splitNightsByStatus } from "@/server/nights";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Mes soirées") };

export default async function NightsPage({ searchParams }: {
  searchParams: Promise<{ recherche?: string | string[]; periode?: string | string[] }>;
}) {
  const { recherche, periode } = await searchParams;
  const query = typeof recherche === "string" ? recherche.trim().slice(0, 100) : "";
  const period = periode === "passees" ? "passees" : "avenir";
  const normalize = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const nights = await listNights();
  const matches = query ? nights.filter(n =>
    [n.title, n.location, ...n.participants.map(p => p.name)].some(v =>
      v && normalize(v).includes(normalize(query))),
  ) : nights;
  const { upcoming, past } = splitNightsByStatus(matches);
  const items = period === "passees" ? past : upcoming;
  const periodUrl = (p: "avenir" | "passees", q = query) => {
    const params = new URLSearchParams();
    if (p === "passees") params.set("periode", p);
    if (q) params.set("recherche", q);
    const search = params.toString();
    return search ? `/nights?${search}` : "/nights";
  };

  return (
    <div className="flex min-w-0 flex-col gap-6 py-4 lg:py-6">
      <Link href="/jouer" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Jouer
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Organiser</p>
          <h1 className="text-title">Mes soirées</h1>
          <p className="mt-1 text-muted-foreground">Les invitations à venir et les souvenirs passés.</p>
        </div>
        <Link href="/nights/new" className={buttonVariants({ size: "lg" })}>
          <Plus aria-hidden /> Nouvelle soirée
        </Link>
      </header>

      {nights.length === 0 ? (
        <EmptyState
          icon={PartyPopper}
          title="Aucune soirée pour le moment"
          description="Crée ta première soirée et invite tes amis à voter pour les jeux."
        />
      ) : (
        <>
          <nav aria-label="Période des soirées" className="grid grid-cols-2 gap-1 rounded-xl border bg-ticket p-1">
            {([
              ["avenir", `À venir · ${upcoming.length}`],
              ["passees", `Passées · ${past.length}`],
            ] as const).map(([p, label]) => (
              <Link key={p} href={periodUrl(p)} aria-current={period === p ? "page" : undefined}
                className={cn("flex min-h-11 min-w-0 items-center justify-center rounded-lg border px-3 text-center text-sm font-semibold transition-colors",
                  period === p ? "border-border bg-card text-foreground" : "border-transparent text-muted-foreground hover:bg-card/70")}>
                {label}
              </Link>
            ))}
          </nav>
          <form action="/nights" method="get" role="search" className="flex flex-wrap items-center gap-2">
            {period === "passees" ? <input type="hidden" name="periode" value={period} /> : null}
            <div className="relative min-w-0 flex-1 basis-44">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input key={query} type="search" name="recherche" defaultValue={query} maxLength={100}
                aria-label="Rechercher une soirée" placeholder="Titre, lieu ou prénom…"
                className="min-h-11 w-full min-w-0 rounded-lg border border-field bg-card pl-9 pr-3 text-base" />
            </div>
            <button type="submit" className={buttonVariants({ variant: "outline" })}>Rechercher</button>
            {query ? <Link href={periodUrl(period, "")} className={buttonVariants({ variant: "ghost" })}>Tout afficher</Link> : null}
          </form>
          <section aria-label={period === "passees" ? "Soirées passées" : "Soirées à venir"} className="space-y-3">
            {items.length > 0 ? (
              <ul className="grid min-w-0 gap-3 xl:grid-cols-2">
                {items.map((night, i) => <li key={night.id} className="min-w-0">
                  <NightCard night={night} variant={period === "passees" ? "past" : i === 0 ? "next" : "upcoming"} />
                </li>)}
              </ul>
            ) : query ? (
              <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Aucune soirée ne correspond à cette recherche pour cette période.</p>
            ) : (
              <EmptyState
                icon={PartyPopper}
                title={period === "passees" ? "Pas encore de soirée passée" : "Aucune soirée à venir"}
                description={period === "passees" ? "Les soirées passées apparaîtront ici." : "Propose une date ou lance un sondage pour se retrouver."}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
