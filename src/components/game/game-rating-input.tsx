// La fiche et les actions rapides partagent le même curseur que la séance.
// Le geste modifie un brouillon ; une validation explicite enregistre la note.
"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Popover } from "@base-ui/react/popover";
import { Pencil } from "lucide-react";
import { formatRating } from "@/lib/rating";
import { Button } from "@/components/ui/button";
import { setRatingAction } from "@/app/(owner)/library/[id]/actions";
import { ScoreRating } from "@/components/game/score-rating";

type Props = {
  gameId: string;
  rating: number | null;
  compact?: boolean;
};

export function GameRatingInput({ gameId, rating, compact = false }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(rating);
  const [draft, setDraft] = useState(rating);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const saving = useRef(false);
  const dirty = draft !== value;

  function changeOpen(next: boolean) {
    if (next && !saving.current) setDraft(value);
    setOpen(next);
  }

  function save() {
    if (saving.current || !dirty) return;
    saving.current = true;
    const next = draft;
    startTransition(async () => {
      try {
        const result = await setRatingAction(gameId, next, value);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setValue(next);
        if (compact) setOpen(false);
        router.refresh();
      } catch {
        toast.error("La note n'a pas été enregistrée. Réessaie.");
      } finally {
        saving.current = false;
      }
    });
  }

  const editor = (
    <div className="w-full min-w-0 space-y-2">
      <ScoreRating value={draft} onChange={setDraft} size="lg" disabled={isPending} />
      <Button type="button" className="w-full" disabled={!dirty || isPending} loading={isPending} onClick={save}>Valider ma note</Button>
    </div>
  );
  if (!compact) return editor;

  return (
    <Popover.Root modal={false} open={open} onOpenChange={changeOpen}>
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
            <Popover.Close className="mt-2 min-h-11 w-full rounded-lg border-t text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">{dirty ? "Annuler" : "Terminé"}</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
