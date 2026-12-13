// Page Mes soirées — liste séparée à venir / passées, en billets.

import Link from "next/link";
import { PartyPopper, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { NightCard } from "@/components/night/night-card";
import { listNights, splitNightsByStatus } from "@/server/nights";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Mes soirées") };

export default async function NightsPage({ searchParams }: {
  searchParams: Promise<{ recherche?: string | string[] }>;
}) {
  const { recherche } = await searchParams;
  const query = typeof recherche === "string" ? recherche.trim().slice(0, 100) : "";
  const normalize = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const nights = await listNights();
  const matches = query ? nights.filter(n =>
    [n.title, n.location, ...n.participants.map(p => p.name)].some(v =>
      v && normalize(v).includes(normalize(query))),
  ) : nights;
  const { upcoming, past } = splitNightsByStatus(matches);

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl">Mes soirées</h1>
          <p className="mt-1 text-muted-foreground">
            {upcoming.length} à venir · {past.length} passée
            {past.length > 1 ? "s" : ""}
          </p>
        </div>

        <Link
          href="/nights/new"
          className={buttonVariants({ size: "lg" })}
        >
          <Plus />
          Nouvelle soirée
        </Link>
      </div>

      {nights.length === 0 ? (
        <EmptyState
          icon={PartyPopper}
          title="Aucune soirée pour le moment"
          description="Crée ta première soirée et invite tes amis à voter pour les jeux."
          action={
            <Link
              href="/nights/new"
              className={buttonVariants({ size: "default" })}
            >
              <Plus />
              Nouvelle soirée
            </Link>
          }
        />
      ) : (
        <>
          <form action="/nights" method="get" role="search" className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
            <input key={query} type="search" name="recherche" defaultValue={query} maxLength={100}
              aria-label="Rechercher une soirée" placeholder="Titre, lieu ou prénom…"
              className="min-h-11 min-w-0 flex-1 basis-44 rounded-xl border bg-background px-3" />
            <button type="submit" className="min-h-11 cursor-pointer rounded-xl bg-[#123d35] px-4 font-semibold text-white">Rechercher</button>
            {query && <Link href="/nights" className="p-2 text-sm underline">Tout afficher</Link>}
          </form>
          {matches.length === 0 ? <p>Aucune soirée ne correspond à cette recherche.</p>
            : !upcoming.length && !query ? (
              <Link href="/nights/new" className="animate-fade-up space-y-3 rounded-3xl bg-[#302b44] p-6 text-white">
                <h2 className="font-serif text-3xl font-bold">Quand est-ce qu’on rejoue ?</h2>
                <p>Propose plusieurs dates et laisse tes invités indiquer leurs disponibilités.</p>
                <span className="inline-block font-semibold text-[#ffcd83]">Organiser une soirée →</span>
              </Link>
            ) : null}
          {upcoming.length > 0 ? (
            <section className="space-y-3">
              <h2 className="font-serif text-2xl font-bold">
                À venir
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {upcoming.map((night, i) => (
                  <NightCard
                    key={night.id}
                    night={night}
                    // La plus proche porte la signature du billet d'accueil.
                    variant={i === 0 ? "next" : "upcoming"}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {past.length > 0 ? (
            <section className="space-y-3">
              <h2 className="font-serif text-2xl font-bold">
                Passées
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {past.map((night) => (
                  <NightCard key={night.id} night={night} variant="past" />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
