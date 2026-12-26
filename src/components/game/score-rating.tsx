// Note personnelle de 1 à 10. Deux lignes de cinq cibles tactiles plutôt
// qu'une grande rangée d'étoiles. Les dix valeurs entières restent en un
// toucher ; le champ précis accepte aussi les demi-points, sans arrondi.

"use client";

import { useId, useState, type ComponentPropsWithoutRef } from "react";
import { formatRating, parseRating, RATING_MAX } from "@/lib/rating";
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
  const preciseId = useId();
  const [precise, setPrecise] = useState("");
  const [invalid, setInvalid] = useState(false);

  function choose(score: number | null) {
    setPrecise("");
    setInvalid(false);
    onChange(score);
  }

  function confirmPrecise() {
    if (disabled) return;
    const score = parseRating(precise);
    if (score == null) {
      setInvalid(true);
      return;
    }
    choose(score);
  }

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
            onClick={() => choose(null)}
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
            onClick={() => choose(score)}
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
      <div className="space-y-1">
        <label
          htmlFor={preciseId}
          className={cn("text-xs font-medium", paper ? "text-paper-muted" : "text-muted-foreground")}
        >
          Note précise (ex. 8,5)
        </label>
        <div className="flex items-center gap-1">
          <input
            id={preciseId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${preciseId}-error` : undefined}
            disabled={disabled}
            value={precise}
            onChange={(event) => {
              setPrecise(event.target.value);
              setInvalid(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                confirmPrecise();
              }
            }}
            placeholder="8,5"
            className="min-h-11 w-0 flex-1 rounded-lg border border-input bg-card px-2 text-base text-card-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="button"
            aria-label="Valider la note précise"
            disabled={disabled || precise.trim() === ""}
            onClick={confirmPrecise}
            className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm font-semibold text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Valider
          </button>
        </div>
        {invalid ? (
          <p id={`${preciseId}-error`} role="alert" className={cn("text-xs font-medium", paper ? "text-paper-accent" : "text-destructive")}>
            Entre 1 et 10, par pas de 0,5.
          </p>
        ) : null}
      </div>
    </div>
  );
}
