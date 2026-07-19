// Placeholder visuel d'un jeu sans image : monogramme (initiale en
// Fraunces) sur un fond teinté dérivé du nom (hue déterministe). Chaque
// jeu garde ainsi une identité stable partout dans l'app — fini les dés
// ambre identiques.
//
// Server Component (aucun état) — la teinte est passée en variable CSS,
// les classes arbitraires Tailwind déclinent light/dark dessus.

import { cn } from "@/lib/utils";

/** Hue 0-359 stable pour un nom donné (hash trivial, pas de crypto).
 *  Exporté : la vue étagère (/shelf) dérive la palette des boîtes du même
 *  hash — un jeu garde la même teinte partout. */
export function hueOf(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) % 360;
  }
  return h;
}

type Props = {
  name: string;
  className?: string;
  /** "lg" (fiche, cards) ou "sm" (vignettes compactes). */
  size?: "lg" | "sm";
};

export function GamePlaceholder({ name, className, size = "lg" }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div
      aria-hidden
      style={{ "--mono-h": hueOf(name) } as React.CSSProperties}
      className={cn(
        "flex items-center justify-center",
        "bg-[hsl(var(--mono-h)_60%_90%)] text-[hsl(var(--mono-h)_45%_32%)]",
        "dark:bg-[hsl(var(--mono-h)_35%_18%)] dark:text-[hsl(var(--mono-h)_50%_72%)]",
        className,
      )}
    >
      <span
        className={cn(
          "select-none font-heading font-semibold opacity-80",
          size === "lg" ? "text-5xl" : "text-2xl",
        )}
      >
        {initial}
      </span>
    </div>
  );
}
