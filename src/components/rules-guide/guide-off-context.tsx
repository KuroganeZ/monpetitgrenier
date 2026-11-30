// La pastille d'une case « Hors partie » du guide (tuile de thème, ligne ou
// carte de fiche) : « Hors partie · seulement en Solo ». Posée DANS la case
// grisée (classe mpg-hors-partie, globals.css), qui reste cliquable.

import { EyeOff } from "lucide-react";
import { OFF_CONTEXT_LABEL } from "@/lib/rules-guide/context";
import { cn } from "@/lib/utils";

export function OffContextPill({ reason, className }: { reason?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-full bg-card px-2 py-0.5 text-xs font-bold text-foreground",
        className,
      )}
    >
      <EyeOff className="size-3 shrink-0" strokeWidth={2.5} aria-hidden />
      {OFF_CONTEXT_LABEL}
      {reason ? ` · ${reason}` : null}
    </span>
  );
}
