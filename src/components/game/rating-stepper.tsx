"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { formatRating, formatRatingValue, RATING_MIN, RATING_MAX, RATING_STEP } from "@/lib/rating";

/** Stepped personal note only; never use for BGG or a recorded game's score.
 * From an unrated game, + starts at the legal minimum (1); 0 is not a note. */
export function RatingStepper({
  value, onChange, disabled = false,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
}) {
  const display = value === null ? "Non noté" : formatRating(value);
  return (
    <div role="group" aria-label="Ma note sur 10" className="w-full max-w-64 space-y-2">
      <output aria-live="polite" className="block font-heading text-3xl font-semibold tabular-nums">{display}</output>
      <div className="flex items-center justify-between gap-2">
        <IconButton aria-label="Retirer 0,5" disabled={disabled || value === null || value <= RATING_MIN}
          onClick={() => value !== null && onChange(Math.max(RATING_MIN, value - RATING_STEP))}>
          <Minus aria-hidden />
        </IconButton>
        <span className="text-center text-sm text-muted-foreground">Pas de {formatRatingValue(RATING_STEP)}</span>
        <IconButton aria-label="Ajouter 0,5" disabled={disabled || value === RATING_MAX}
          onClick={() => onChange(value === null ? RATING_MIN : Math.min(RATING_MAX, value + RATING_STEP))}>
          <Plus aria-hidden />
        </IconButton>
      </div>
      <Button type="button" variant="quiet" disabled={disabled || value === null} onClick={() => onChange(null)}>
        Effacer la note
      </Button>
    </div>
  );
}
