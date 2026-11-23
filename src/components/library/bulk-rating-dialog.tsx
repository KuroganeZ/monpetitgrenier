// Sélection multiple : poser la même note perso (de 0,5 à 5 étoiles) sur
// tous les jeux choisis, ou l'effacer.
//
// Mêmes étoiles que la note d'un toucher (StarRating, au demi-point près),
// puis « Appliquer » : dix lignes « 5 / 4,5 / 4… » auraient fait une
// liste trop longue pour un téléphone.

"use client";

import { useState } from "react";
import { Check, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StarRating } from "@/components/game/star-rating";
import { countGames } from "@/lib/bulk";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  /** En demi-étoiles (1..10) ; null = effacer la note. */
  onApply: (rating: number | null) => void;
};

export function BulkRatingDialog({
  open,
  onOpenChange,
  count,
  onApply,
}: Props) {
  const [rating, setRating] = useState<number | null>(null);

  function apply(value: number | null) {
    onApply(value);
    onOpenChange(false);
    setRating(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet>
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Noter {countGames(count)}</DialogTitle>
          <DialogDescription>
            La même note pour tous. Touche une étoile deux fois pour une
            demi-étoile.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-center px-4 py-5">
          <StarRating value={rating} onChange={setRating} size="lg" />
        </div>

        <div className="flex gap-2 border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => apply(null)}
          >
            <Eraser />
            Effacer la note
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={rating == null}
            onClick={() => apply(rating)}
          >
            <Check />
            Appliquer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
