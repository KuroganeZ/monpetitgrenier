// Visualisation compacte de la complexité d'un jeu sur N points (5 par défaut).
// 1 = très simple, 5 = très exigeant.

import { cn } from "@/lib/utils";

type Props = {
  value: number | null | undefined;
  max?: number;
  className?: string;
};

export function ComplexityDots({ value, max = 5, className }: Props) {
  if (value == null) return null;
  const filled = Math.round(value);

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      // Une image pour les lecteurs d'écran : sans rôle, un aria-label sur
      // un <span> n'est pas lu (axe : aria-prohibited-attr).
      role="img"
      aria-label={`Complexité ${value.toFixed(1)} sur ${max}`}
      title={`Complexité ${value.toFixed(1)} / ${max}`}
    >
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            i < filled ? "bg-foreground" : "bg-muted-foreground/30",
          )}
        />
      ))}
    </span>
  );
}
