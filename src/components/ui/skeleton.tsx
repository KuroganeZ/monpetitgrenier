// Skeleton primitive — rectangle gris animé qui simule le contenu en cours
// de chargement. Utilisé dans les loading.tsx pour donner une perception
// d'instantanéité pendant que les Server Components fetchent leurs données.

import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("motion-safe:animate-pulse rounded-xl bg-muted", className)}
      {...props}
    />
  );
}
