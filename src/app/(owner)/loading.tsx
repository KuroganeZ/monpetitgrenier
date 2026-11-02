// Skeleton par défaut des pages owner sans loading.tsx dédié (/tonight,
// /more…) : un gabarit générique titre + blocs. L'accueil a le sien.

import { Skeleton } from "@/components/ui/skeleton";

export default function OwnerLoading() {
  return (
    <div className="flex flex-col gap-8 py-4 lg:py-8" aria-busy="true">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    </div>
  );
}
