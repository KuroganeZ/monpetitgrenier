// Intertitre d'un palier de note (tri « Mes préférés ») : cinq étoiles,
// dont celles du palier sont pleines, puis son nom.
//
// Avant, chaque palier avait sa pastille de couleur (vermillon, moutarde,
// sapin…) : cinq aplats différents empilés sur la page, lourds en sombre.
// Les étoiles suffisent à dire le rang ; elles sont moutarde partout,
// comme le jeton de note des cartes.

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const TIERS = 5;

type Props = {
  tier: number;
  label: string;
  className?: string;
};

export function RatingTierLabel({ tier, label, className }: Props) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="inline-flex items-center gap-px" aria-hidden>
        {Array.from({ length: TIERS }, (_, i) => (
          <Star
            key={i}
            className={cn(
              "size-3.5",
              i < tier
                ? "fill-mustard-400 text-mustard-500 dark:fill-mustard-300 dark:text-mustard-300"
                : "text-foreground/25",
            )}
          />
        ))}
      </span>
      <span className="sr-only">
        {tier} étoile{tier > 1 ? "s" : ""} :{" "}
      </span>
      {label}
    </span>
  );
}
