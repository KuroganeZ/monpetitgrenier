// « Déjà fait » sur une étape de la première partie : lu dans la
// progression locale du chemin (navigateur), jamais en base. Facultatif :
// sans stockage, rien ne s'affiche.

"use client";

import { Check } from "lucide-react";
import { useCheminProgress } from "./chemin-progress";

export function EtapeDone({ storageKey, etapeId }: { storageKey: string; etapeId: string }) {
  const progress = useCheminProgress(storageKey);
  if (!progress.chapters[etapeId]?.done) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-teal/15 px-2 py-0.5 text-xs font-semibold text-teal">
      <Check className="size-3.5" aria-hidden />
      Déjà fait
    </span>
  );
}
