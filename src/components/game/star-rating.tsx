// Note interactive en étoiles (1..5). Cliquer sur la même valeur la désactive.
//
// Taille « lg » pour le doigt : chaque étoile est une cible de 44 px
// (appui long sur une boîte, fiche du jeu au téléphone).

"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  size?: "md" | "lg";
};

export function StarRating({ value, onChange, disabled, size = "md" }: Props) {
  const lg = size === "lg";
  return (
    <div className={cn("inline-flex items-center", lg ? "gap-0" : "gap-1")}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value != null && n <= value;
        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(value === n ? null : n)}
            aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
            aria-pressed={value === n}
            className={cn(
              "rounded transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              lg ? "p-1.5" : "p-0.5",
              disabled
                ? "cursor-not-allowed opacity-50"
                : "hover:scale-110 cursor-pointer motion-safe:active:scale-95",
            )}
          >
            <Star
              className={cn(
                "transition",
                lg ? "size-8" : "size-6",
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
          className={cn(
            "ml-2 text-xs text-muted-foreground underline-offset-2 hover:underline",
            lg && "min-h-11 px-1",
          )}
        >
          Effacer
        </button>
      ) : null}
    </div>
  );
}
