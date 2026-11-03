// Intertitre d'un palier de note (tri « Mes préférés ») : une pastille de
// couleur, ses étoiles et son nom. Avant, « ★★★★★ Coups de cœur » en
// noir se confondait avec le texte ; chaque palier a maintenant sa
// couleur de la palette, du vermillon (le meilleur) à la prune.

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Aplat et encre de chaque palier, en clair et en sombre. */
const TIER_COLORS: Record<number, string> = {
  5: "bg-vermillon-100 text-vermillon-800 dark:bg-vermillon-950 dark:text-vermillon-200",
  4: "bg-mustard-100 text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200",
  3: "bg-sapin-100 text-sapin-800 dark:bg-sapin-950 dark:text-sapin-200",
  2: "bg-ardoise-100 text-ardoise-800 dark:bg-ardoise-950 dark:text-ardoise-200",
  1: "bg-prune-100 text-prune-800 dark:bg-prune-950 dark:text-prune-200",
};

type Props = {
  tier: number;
  label: string;
  className?: string;
};

export function RatingTierLabel({ tier, label, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5",
        TIER_COLORS[tier],
        className,
      )}
    >
      <span className="inline-flex items-center" aria-hidden>
        {Array.from({ length: tier }, (_, i) => (
          <Star key={i} className="size-3.5 fill-current" />
        ))}
      </span>
      <span className="sr-only">
        {tier} étoile{tier > 1 ? "s" : ""} :{" "}
      </span>
      {label}
    </span>
  );
}
