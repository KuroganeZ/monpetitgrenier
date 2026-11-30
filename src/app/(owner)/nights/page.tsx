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

export default async function NightsPage() {
  const nights = await listNights();
  const { upcoming, past } = splitNightsByStatus(nights);

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-title">Mes soirées</h1>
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
          {upcoming.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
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
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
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
