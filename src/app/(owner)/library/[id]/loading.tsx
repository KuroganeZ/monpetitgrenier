// Squelette de la fiche jeu, affiché dès le toucher d'une boîte pendant
// que le serveur prépare la fiche.
//
// Client Component : si l'on vient de toucher une boîte dans la
// ludothèque, son image est déjà là (cf. components/game/cover-flight.tsx)
// et s'affiche aussitôt à sa place dans l'en-tête : la boîte vole jusqu'à
// la fiche sans attendre le serveur. Mêmes dimensions que GameDetailHero.

"use client";

import { useParams } from "next/navigation";
import { CoverFlight } from "@/components/game/cover-flight";
import { useCoverFlightSrc } from "@/components/game/cover-flight-client";
import { Skeleton } from "@/components/ui/skeleton";

export default function GameDetailLoading() {
  const { id } = useParams<{ id: string }>();
  const src = useCoverFlightSrc(id);
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6" aria-busy="true">
      <Skeleton className="h-5 w-32" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
        <div className="relative w-64 max-w-[calc(100%-3.5rem)] shrink-0 sm:w-72">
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
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}
