// Badge de catégorie d'action. Distinction par LABEL + ICÔNE (pas couleur
// seule → a11y). Grammaire de formes géométriques = V2.

import { Flag, Gift, Sparkles, Swords, Zap, type LucideIcon } from "lucide-react";
import type { ActionCategory } from "@/lib/validation/player-aid";

const MAP: Record<ActionCategory, { label: string; icon: LucideIcon; cls: string }> = {
  principale: {
    label: "Principale",
    icon: Swords,
    cls: "bg-mustard-100 text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200",
  },
  bonus: {
    label: "Bonus",
    icon: Sparkles,
    cls: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200",
  },
  gratuite: {
    label: "Gratuite",
    icon: Gift,
    cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  },
  reaction: {
    label: "Réaction",
    icon: Zap,
    cls: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200",
  },
  finDeTour: {
    label: "Fin de tour",
    icon: Flag,
    cls: "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-200",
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
