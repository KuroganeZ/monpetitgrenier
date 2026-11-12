// Badge de catégorie d'action. Distinction par LABEL + ICÔNE (pas couleur
// seule → a11y). Grammaire de formes géométriques = V2.

import { Flag, Gift, Sparkles, Swords, Zap, type LucideIcon } from "lucide-react";
import type { ActionCategory } from "@/lib/validation/player-aid";

const MAP: Record<ActionCategory, { label: string; icon: LucideIcon; cls: string }> = {
  principale: {
    label: "Principale",
    icon: Swords,
    cls: "bg-mustard-100 text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-200",
  },
  bonus: {
    label: "Bonus",
    icon: Sparkles,
    cls: "bg-ardoise-100 text-ardoise-900 dark:bg-ardoise-300/15 dark:text-ardoise-200",
  },
  gratuite: {
    label: "Gratuite",
    icon: Gift,
    cls: "bg-sapin-100 text-sapin-900 dark:bg-sapin-300/15 dark:text-sapin-200",
  },
  reaction: {
    label: "Réaction",
    icon: Zap,
    cls: "bg-vermillon-100 text-vermillon-900 dark:bg-vermillon-300/15 dark:text-vermillon-200",
  },
  finDeTour: {
    label: "Fin de tour",
    icon: Flag,
    cls: "bg-muted text-foreground",
  },
};

export function CategoryBadge({ category }: { category: ActionCategory }) {
  const { label, icon: Icon, cls } = MAP[category];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      {label}
    </span>
  );
}
