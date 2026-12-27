// Squelette d'une fiche jeu (propriétaire ou invité), affiché dès le
// toucher d'une boîte pendant que le serveur prépare la fiche.
//
// Si l'on vient de toucher une boîte, son image est déjà là (cf.
// cover-flight.tsx) et s'affiche aussitôt à sa place dans l'en-tête : la
// boîte vole jusqu'à la fiche sans attendre le serveur. Mêmes dimensions
// que GameDetailHero.

"use client";

import { CoverFlight } from "@/components/game/cover-flight";
import { useCoverFlightSrc } from "@/components/game/cover-flight-client";
import { Skeleton } from "@/components/ui/skeleton";

export function GameDetailSkeleton({ gameId: id, owner = false }: { gameId: string; owner?: boolean }) {
  const src = useCoverFlightSrc(id);
  const placeholder = (
    <div className="relative overflow-hidden rounded-md border border-paper-edge bg-paper-tint aspect-square lg:aspect-[1.5]">
      {src !== null ? (
        <CoverFlight gameId={id}>
          <div className="absolute inset-0">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- image déjà chargée par la grille
              <img src={src} alt="" className="size-full object-contain" />
            ) : null}
          </div>
        </CoverFlight>
      ) : null}
    </div>
  );
  if (owner) return (
    <div className="flex flex-col gap-3 py-3 lg:gap-5 lg:py-5" aria-busy="true">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="size-11 rounded-full" />
      </div>
      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,36%)_minmax(0,1fr)] lg:gap-5">
        <div className="grid min-w-0 grid-cols-[90px_minmax(0,1fr)] gap-3 rounded-xl border bg-card p-3 min-[360px]:grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)] lg:grid-cols-1">
          {placeholder}
          <div className="min-w-0 space-y-3">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-4/5 lg:h-12" />
            <div className="grid grid-cols-2 gap-3"><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /></div>
          </div>
          <Skeleton className="col-span-full h-9" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-14 w-full rounded-xl" />
    </div>
  );
  return (
    <div className="flex flex-col gap-4 py-3 lg:gap-5 lg:py-5" aria-busy="true">
      <Skeleton className="h-5 w-32" />
      <div className="flex items-start gap-3 sm:items-center sm:gap-6">
        <div className="relative w-28 shrink-0 sm:w-48">
          <div className="rounded-2xl border border-paper-edge bg-paper p-2 shadow-[0_4px_0_var(--paper-shadow)]">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-tint">
              {src !== null ? (
                <CoverFlight gameId={id}>
                  <div className="absolute inset-0">
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element -- l'image déjà chargée par la grille, telle quelle
                      <img src={src} alt="" className="size-full object-contain" />
                    ) : null}
                  </div>
                </CoverFlight>
              ) : null}
            </div>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex gap-2">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-7 w-20" />
          </div>
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}
