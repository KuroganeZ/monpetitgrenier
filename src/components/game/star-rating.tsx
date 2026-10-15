// Note interactive en étoiles (1..5). Cliquer sur la même valeur la désactive.

"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

export function StarRating({ value, onChange, disabled }: Props) {
  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value != null && n <= value;
        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(value === n ? null : n)}
            aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
            className={cn(
              "rounded p-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              disabled
                ? "cursor-not-allowed opacity-50"
                : "hover:scale-110 cursor-pointer",
            )}
          >
            <Star
              className={cn(
                "size-6 transition",
                filled
                  ? "fill-mustard-500 text-mustard-500"
                  : "text-muted-foreground/30",
              )}
            />
          </button>
        );
      })}
      {value != null ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          className="ml-2 text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          Effacer
        </button>
      ) : null}
    </div>
  );
}
