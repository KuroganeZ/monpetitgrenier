// Squelette de la ludothèque (l'accueil), affiché pendant que la page
// charge ses jeux. Il reprend la mise en page réelle — titre, recherche,
// pastilles, segment, grille de boîtes carrées — pour que rien ne saute
// quand les jaquettes arrivent.
//
// Dans son propre groupe de routes : le squelette générique de
// (owner)/loading.tsx reste celui des autres pages (/tonight, /more…).

import { Skeleton } from "@/components/ui/skeleton";

export default function LudothequeLoading() {
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6" aria-busy="true">
      <span className="sr-only">Chargement de la ludothèque…</span>

      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="size-10 rounded-lg md:h-10 md:w-36" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-11 w-full rounded-lg md:h-8" />
        <div className="flex gap-2 overflow-hidden">
          {[24, 22, 20, 28, 24, 20].map((w, i) => (
            <Skeleton
              key={i}
              className="h-9 shrink-0 rounded-full"
              style={{ width: `${w * 4}px` }}
            />
          ))}
        </div>
        <Skeleton className="h-11 w-full rounded-lg md:h-9" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-44" />
        <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-5 md:gap-x-5 md:gap-y-6 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
