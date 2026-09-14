// Skeleton pour la liste des soirées.

import { Skeleton } from "@/components/ui/skeleton";

export default function NightsLoading() {
  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-10 w-44" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl bg-card shadow-xs p-5">
              <Skeleton className="h-5 w-3/4" />
              <div className="mt-3 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
