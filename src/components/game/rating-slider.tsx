"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { formatRatingValue, RATING_MIN, RATING_MAX, RATING_STEP } from "@/lib/rating";
import { cn } from "@/lib/utils";

const INITIAL_VALUE = 7;

/** Shared personal rating control. Dragging only changes the draft;
 * the parent decides when to write it to the database. */
export function RatingSlider({ value, onChange, disabled = false, id, mutedClassName }: {
  value: number | null;
  onChange: (value: number) => void;
  disabled?: boolean;
  id?: string;
  mutedClassName?: string;
}) {
  const generatedId = useId();
  const sliderId = id ?? generatedId;
  const sliderValue = value ?? INITIAL_VALUE;
  function choose(note: number) {
    if (!disabled) onChange(Math.max(RATING_MIN, Math.min(RATING_MAX, note)));
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="space-y-1">
        <label htmlFor={sliderId} className={cn("text-sm font-semibold text-muted-foreground", mutedClassName)}>Ajuster la note par demi-point</label>
        <input id={sliderId} type="range" min={RATING_MIN} max={RATING_MAX} step={RATING_STEP} value={sliderValue}
          disabled={disabled}
          aria-valuetext={`${formatRatingValue(sliderValue)} sur 10${value === null ? " (pas encore choisie)" : ""}`}
          onChange={(event) => choose(Number(event.target.value))}
          onPointerUp={(event) => { if (event.isPrimary && value === null) choose(Number(event.currentTarget.value)); }}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(sliderValue); } }}
          className="block min-h-11 w-full cursor-pointer accent-primary focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed" />
        <div aria-hidden className={cn("flex justify-between text-xs font-semibold text-muted-foreground tabular-nums", mutedClassName)}><span>1</span><span>5,5</span><span>10</span></div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="outline" className="min-w-20" disabled={disabled || sliderValue <= RATING_MIN} onClick={() => choose(sliderValue - RATING_STEP)}>− 0,5</Button>
        <Button type="button" variant="outline" className="min-w-20" disabled={disabled || sliderValue >= RATING_MAX} onClick={() => choose(sliderValue + RATING_STEP)}>+ 0,5</Button>
      </div>
    </div>
  );
}
