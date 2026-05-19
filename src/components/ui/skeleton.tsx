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
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}
