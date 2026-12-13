// Skeleton par défaut des pages owner sans loading.tsx dédié (/tonight,
// /more…) : un gabarit générique titre + blocs. L'accueil a le sien.

import { Skeleton } from "@/components/ui/skeleton";

export default function OwnerLoading() {
  return (
    <div className="flex flex-col gap-8 py-4 lg:py-8" aria-busy="true">
      <span className="sr-only" role="status">Chargement de la page…</span>
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
    </div>
  );
}
