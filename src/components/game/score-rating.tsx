// Note personnelle de 1 à 10. Deux lignes de cinq cibles tactiles plutôt
// qu'une grande rangée d'étoiles. Un toucher = la valeur exacte ; effacer
// est une action distincte, jamais un 0.

"use client";

import type { ComponentPropsWithoutRef } from "react";
import { formatRating, RATING_MAX } from "@/lib/rating";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentPropsWithoutRef<"div">, "onChange"> & {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  size?: "md" | "lg";
  /** Carte de tri, toujours en papier clair, même avec le thème sombre. */
  paper?: boolean;
};

export function ScoreRating({
  value, onChange, disabled, size = "md", paper = false, className, ...props
}: Props) {
  return (
    <div
      {...props}
      role="group"
      aria-label="Ma note sur 10"
      className={cn("w-full max-w-64 space-y-2", className)}
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <span
          className={cn("font-bold tabular-nums", value == null
            ? cn("text-sm", paper ? "text-paper-muted" : "text-muted-foreground")
            : cn("text-lg text-mustard-800", !paper && "dark:text-mustard-300"))}
          aria-live="polite"
        >
          {value == null ? "Non noté" : formatRating(value)}
        </span>
        {value != null ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className={cn("min-h-11 rounded px-2 text-xs underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", paper ? "text-paper-muted" : "text-muted-foreground")}
          >
            Effacer
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {Array.from({ length: RATING_MAX }, (_, i) => i + 1).map((score) => (
          <button
            key={score}
            type="button"
            aria-label={`${score} sur ${RATING_MAX}`}
            aria-pressed={value === score}
            disabled={disabled}
            onClick={() => onChange(score)}
            className={cn(
              "min-h-11 rounded-lg border font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              size === "lg" ? "text-base" : "text-sm",
              value === score
                ? "border-foreground bg-foreground text-background"
                : "border-input bg-card text-foreground hover:bg-muted",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            {score}
          </button>
        ))}
      </div>
    </div>
  );
}
