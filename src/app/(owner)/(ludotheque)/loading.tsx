// Squelette de la ludothèque lors d'une entrée sur la route. Le titre,
// la hauteur de la barre de recherche et les colonnes sont ceux du rendu
// réel. Pendant un replace de recherche, on garde le rendu déjà révélé
// et son champ actif ; le statut de la barre annonce l'attente.

import { LibraryHeading } from "@/components/library/library-heading";
import { LIBRARY_GRID, LIBRARY_PAGE, LIBRARY_TOOLBAR } from "@/components/library/library-layout";
import { Skeleton } from "@/components/ui/skeleton";

export default function LudothequeLoading() {
  return (
    <div data-library-loading className={LIBRARY_PAGE} aria-busy="true">
      <span className="sr-only" role="status">Chargement de la ludothèque…</span>
      <LibraryHeading />

      <div className={LIBRARY_TOOLBAR} aria-hidden="true">
        <div className="flex items-center gap-2">
          <Skeleton className="h-11 min-w-0 flex-1 rounded-xl md:h-10" />
          <Skeleton className="h-11 w-30 shrink-0 rounded-lg md:h-10" />
          <Skeleton className="hidden h-10 w-46 shrink-0 rounded-lg md:block" />
          <Skeleton className="size-11 shrink-0 rounded-lg md:size-10" />
        </div>
        <Skeleton className="h-5 w-32" />
      </div>

      <div className="flex gap-2 overflow-hidden" aria-hidden="true">
        {[24, 36, 24, 28, 24, 24].map((w, i) => (
          <Skeleton key={i} className="h-11 shrink-0 rounded-xl" style={{ width: `${w * 4}px` }} />
        ))}
      </div>

      <div className="space-y-3" aria-hidden="true">
        <Skeleton className="h-10 w-44" />
        <div className={LIBRARY_GRID}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1.5 rounded-xl border bg-card p-2">
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
