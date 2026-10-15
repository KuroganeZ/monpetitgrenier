// Texte long repliable : tronqué à N lignes (line-clamp) avec un bouton
// « Lire la suite / Réduire ». Sous le seuil, rend un simple paragraphe —
// pas de bouton inutile. Client component minimal (un seul useState).

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  text: string;
  /** Longueur (chars) sous laquelle on n'affiche pas le bouton. */
  threshold?: number;
  className?: string;
};

export function ExpandableText({ text, threshold = 400, className }: Props) {
  const [open, setOpen] = useState(false);
  const clampable = text.length > threshold;

  if (!clampable) {
    return <p className={cn("whitespace-pre-line", className)}>{text}</p>;
  }

  return (
    <div>
      <p
        className={cn(
          "whitespace-pre-line",
          !open && "line-clamp-5",
          className,
        )}
      >
        {text}
      </p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-2 text-sm font-medium text-mustard-700 underline-offset-4 transition hover:underline dark:text-mustard-400"
      >
        {open ? "Réduire" : "Lire la suite"}
      </button>
    </div>
  );
}
