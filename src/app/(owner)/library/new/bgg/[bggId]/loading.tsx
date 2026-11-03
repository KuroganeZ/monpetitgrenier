// Squelette de l'étape « Vérifie » pendant la lecture des détails BGG
// (une seconde ou deux quand ils ne sont pas déjà en cache).

import { Skeleton } from "@/components/ui/skeleton";

export default function VerifyBggGameLoading() {
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Skeleton className="h-4 w-40" />

      <div className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>

      {/* Nom, joueurs, durée, tags */}
      <div className="space-y-4">
        <Skeleton className="h-11 w-full" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
        <Skeleton className="h-24 w-full" />
      </div>

      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}
