// Ma note sur un jeu, posée d'un toucher : la note s'affiche
// tout de suite, l'enregistrement suit. Sert dans l'appui long sur une
// boîte (CoverQuickActions) et dans le résumé compact de la fiche.
//
// Appelle la Server Action directement : comme PlayedBeforeButton, ce
// composant ne vit que côté propriétaire.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Popover } from "@base-ui/react/popover";
import { Pencil } from "lucide-react";
import { formatRating } from "@/lib/rating";

import { setRatingAction } from "@/app/(owner)/library/[id]/actions";
import { ScoreRating } from "@/components/game/score-rating";

type Props = {
  gameId: string;
  rating: number | null;
  /** Fiche Rayons : la valeur est visible, l'éditeur réutilisé s'ouvre au besoin. */
  compact?: boolean;
};

export function GameRatingInput({ gameId, rating, compact = false }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(rating);
  const [isPending, startTransition] = useTransition();

  function change(next: number | null) {
    // Un toucher à la fois : deux enregistrements croisés pourraient
    // arriver dans le désordre. On ne grise pas les contrôles pour autant
    // (elles clignoteraient à chaque note).
    if (isPending) return;
    const previous = value;
    setValue(next);
    startTransition(async () => {
      const result = await setRatingAction(gameId, next);
      if (!result.ok) {
        setValue(previous);
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  const editor = <ScoreRating value={value} onChange={change} size="lg" />;
  if (!compact) return editor;

  return (
    <Popover.Root modal={false}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">Ma note personnelle</p>
          <p className="mt-1 text-xs text-muted-foreground">Par demi-point · modifiable</p>
          <p aria-live="polite" data-rating-summary className="mt-1 text-title text-4xl leading-none text-primary tabular-nums">
            {value == null ? "Non noté" : formatRating(value)}
          </p>
        </div>
        <Popover.Trigger
          aria-label="Modifier ma note"
          className="grid size-11 shrink-0 place-items-center rounded-xl border bg-card hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Pencil className="size-4" aria-hidden />
        </Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup className="min-w-0 w-72 max-w-[calc(100vw-1rem)] rounded-2xl border bg-card p-3 text-foreground shadow-xl outline-none">
            <Popover.Title className="mb-2 text-sm font-bold">Modifier ma note</Popover.Title>
            {editor}
            <Popover.Close className="mt-2 min-h-11 w-full rounded-lg border-t text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Terminé</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
