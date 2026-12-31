import { LibraryHeading } from "@/components/library/library-heading";
import { LIBRARY_CATALOGUE, LIBRARY_CONTROLS, LIBRARY_GRID, LIBRARY_PAGE, LIBRARY_TOOLBAR } from "@/components/library/library-layout";
import { Skeleton } from "@/components/ui/skeleton";

export default function LudothequeLoading() {
  return (
    <div data-library-loading className={LIBRARY_PAGE} aria-busy="true">
      <span className="sr-only" role="status">Chargement de la ludothèque…</span>
      <LibraryHeading />
      <div className={LIBRARY_TOOLBAR} aria-hidden="true">
        <div className="flex items-center gap-2">
          <Skeleton className="h-12 min-w-0 flex-1 rounded-lg" />
          <Skeleton className="h-12 w-30 shrink-0 rounded-lg" />
        </div>
        <Skeleton className="h-5 w-32" />
      </div>
      <div className={LIBRARY_CONTROLS} aria-hidden="true">
        <Skeleton className="h-11 w-full sm:max-w-xs" />
        <div className="flex items-center gap-2"><Skeleton className="h-11 min-w-0 flex-1 sm:w-48" /><Skeleton className="size-11" /><Skeleton className="size-11" /></div>
      </div>
      <Skeleton className="h-11 w-full lg:hidden" />
      <Skeleton className="hidden h-11 w-full md:block" />
      <div className={LIBRARY_CATALOGUE} aria-hidden="true">
        <div className="min-w-0 space-y-3">
          <Skeleton className="h-11 w-44" />
          <Skeleton className="h-12 w-full" />
          <div className={LIBRARY_GRID}>
            {Array.from({ length: 10 }).map((_, i) => <div key={i} className="min-w-0 space-y-2 rounded-lg border bg-card p-1.5"><Skeleton className="aspect-[10/7] w-full rounded-md" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>)}
          </div>
        </div>
        <div className="hidden rounded-lg border bg-ticket p-3.5 lg:block">
          <Skeleton className="h-12 w-full" />
          {Array.from({ length: 3 }).map((_, i) => <Skeleton className="mt-3 h-16 w-full" key={i} />)}
        </div>
      </div>
    </div>
  );
}
