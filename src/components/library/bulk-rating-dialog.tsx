// Sélection multiple : poser la même note perso (1 à 5 étoiles) sur tous
// les jeux choisis, ou l'effacer. Un toucher sur une ligne applique :
// pas de bouton « Valider » de plus.

"use client";

import { Eraser, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { countGames } from "@/lib/bulk";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  /** null = effacer la note. */
  onApply: (rating: number | null) => void;
};

const RATINGS = [5, 4, 3, 2, 1];

export function BulkRatingDialog({
  open,
  onOpenChange,
  count,
  onApply,
}: Props) {
  function apply(rating: number | null) {
    onApply(rating);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet>
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Noter {countGames(count)}</DialogTitle>
          <DialogDescription>
            La même note pour tous. Touche une ligne pour l&apos;appliquer.
          </DialogDescription>
        </DialogHeader>

        <ul className="divide-y px-2 py-2">
          {RATINGS.map((rating) => (
            <li key={rating}>
              <button
                type="button"
                onClick={() => apply(rating)}
                aria-label={`${rating} étoile${rating > 1 ? "s" : ""}`}
                className="flex min-h-12 w-full items-center gap-1 rounded-lg px-3 transition hover:bg-muted active:bg-muted"
              >
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    aria-hidden
                    className={cn(
                      "size-6",
                      i <= rating
                        ? "fill-mustard-400 text-mustard-500"
                        : "text-muted-foreground/40",
                    )}
                  />
                ))}
              </button>
            </li>
          ))}
        </ul>

        <div className="border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => apply(null)}
          >
            <Eraser />
            Effacer la note
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
