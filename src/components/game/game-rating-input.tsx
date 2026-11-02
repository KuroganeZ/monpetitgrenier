// Ma note sur un jeu, posée d'un toucher : les étoiles se remplissent
// tout de suite, l'enregistrement suit. Sert dans l'appui long sur une
// boîte (CoverQuickActions) et dans le bloc « Mes notes » de la fiche.
//
// Appelle la Server Action directement : comme PlayedBeforeButton, ce
// composant ne vit que côté propriétaire.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { setRatingAction } from "@/app/(owner)/library/[id]/actions";
import { StarRating } from "@/components/game/star-rating";

type Props = {
  gameId: string;
  rating: number | null;
};

export function GameRatingInput({ gameId, rating }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(rating);
  const [isPending, startTransition] = useTransition();

  function change(next: number | null) {
    // Un toucher à la fois : deux enregistrements croisés pourraient
    // arriver dans le désordre. On ne grise pas les étoiles pour autant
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

  return (
    <StarRating value={value} onChange={change} size="lg" />
  );
}
