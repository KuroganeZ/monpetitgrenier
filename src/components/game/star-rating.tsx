// Note interactive en étoiles, au demi-point près (0,5 à 5).
//
// La valeur est en demi-étoiles (1..10, cf. lib/rating.ts). Toucher une
// étoile donne la note pleine (4 → 8) ; la retoucher donne la demi-étoile
// (3,5 → 7) ; une troisième fois efface. Deux zones par étoile auraient
// fait des cibles de 22 px : trop petites pour le doigt.
//
// Taille « lg » pour le doigt : chaque étoile est une cible de 44 px
// (appui long sur une boîte, fiche du jeu au téléphone).

"use client";

import { Star, StarHalf } from "lucide-react";
import { formatStars } from "@/lib/rating";
import { cn } from "@/lib/utils";

type Props = {
  /** En demi-étoiles (1..10), ou null sans note. */
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  size?: "md" | "lg";
};

/** Ce que fait un toucher sur l'étoile n : pleine, puis demie, puis rien. */
function nextValue(value: number | null, n: number): number | null {
  const full = n * 2;
  if (value === full) return full - 1;
  if (value === full - 1) return null;
  return full;
}

export function StarRating({ value, onChange, disabled, size = "md" }: Props) {
  const lg = size === "lg";
  return (
    <div className={cn("inline-flex items-center", lg ? "max-w-full flex-wrap gap-0" : "gap-1")}>
      {[1, 2, 3, 4, 5].map((n) => {
        const full = value != null && value >= n * 2;
        const half = value === n * 2 - 1;
        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(nextValue(value, n))}
            aria-label={
              value === n * 2
                ? `${n} étoile${n > 1 ? "s" : ""}, toucher encore pour ${formatStars(n * 2 - 1)}`
                : `${n} étoile${n > 1 ? "s" : ""}`
            }
            aria-pressed={full || half}
            className={cn(
              "relative rounded transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              lg ? "shrink-0 p-1.5" : "p-0.5",
              disabled
                ? "cursor-not-allowed opacity-50"
                : "hover:scale-110 cursor-pointer motion-safe:active:scale-95",
            )}
          >
            <Star
              aria-hidden
              className={cn(
                "transition",
                lg ? "size-8" : "size-6",
                full
                  ? "fill-mustard-500 text-mustard-600"
                  : "text-muted-foreground/30",
              )}
            />
            {half ? (
              // La moitié gauche remplie, posée sur l'étoile vide.
              <StarHalf
                aria-hidden
                className={cn(
                  "absolute fill-mustard-500 text-mustard-600",
                  lg ? "left-1.5 top-1.5 size-8" : "left-0.5 top-0.5 size-6",
                )}
              />
            ) : null}
          </button>
        );
      })}
      {value != null ? (
        <span className="inline-flex shrink-0 items-center gap-2 pl-2">
          {/* La note en chiffres : « 4,5 » se lit plus vite qu'une demi-étoile. */}
          <span
            className={cn(
              "font-semibold tabular-nums text-mustard-800 dark:text-mustard-300",
              lg ? "text-base" : "text-sm",
            )}
            aria-live="polite"
          >
            {formatStars(value)}
            <span className="sr-only"> sur 5</span>
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className={cn(
              "text-xs text-muted-foreground underline-offset-2 hover:underline",
              lg && "min-h-11 px-1",
            )}
          >
            Effacer
          </button>
        </span>
      ) : null}
    </div>
  );
}
