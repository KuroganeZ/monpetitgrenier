// Contrôle unique de la note personnelle : brouillon par demi-point,
// partagé avec la séance, le formulaire, la fiche et la sélection multiple.
"use client";

import type { ComponentPropsWithoutRef } from "react";
import { formatRating } from "@/lib/rating";
import { cn } from "@/lib/utils";
import { RatingSlider } from "./rating-slider";

type Props = Omit<ComponentPropsWithoutRef<"div">, "onChange"> & {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  size?: "md" | "lg";
  paper?: boolean;
};

export function ScoreRating({
  value, onChange, disabled, size = "md", paper = false, className, ...props
}: Props) {
  const muted = paper ? "text-paper-muted" : "text-muted-foreground";
  return (
    <div {...props} role="group" aria-label="Ma note sur 10"
      className={cn("w-full min-w-0 max-w-64 space-y-3", className)}>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <output className={cn("font-bold tabular-nums", value === null ? cn("text-sm", muted) : cn(size === "lg" ? "text-3xl" : "text-2xl", "text-primary"))} aria-live="polite">
          {value === null ? "Non noté" : formatRating(value)}
        </output>
        {value !== null && <button type="button" disabled={disabled} onClick={() => onChange(null)}
          className={cn("min-h-11 rounded px-2 text-xs underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", muted)}>
          Effacer
        </button>}
      </div>
      <RatingSlider value={value} onChange={onChange} disabled={disabled} mutedClassName={muted} />
    </div>
  );
}
