// Badge pour afficher un tag de jeu — utilisé partout où on liste les
// tags d'un jeu (fiche, card, Dialog, soirée…).
//
// Affiche : emoji (si présent) + nom, avec couleur de fond et texte
// dépendants de la catégorie du tag.

import type { GameTypeCategory } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { typeColorClasses } from "@/lib/type-colors";

type Props = {
  tag: {
    name: string;
    category: GameTypeCategory;
    emoji: string | null;
  };
  className?: string;
};

export function TagBadge({ tag, className }: Props) {
  return (
    <Badge
      variant="secondary"
      className={`font-normal ${typeColorClasses(tag.category)}${
        className ? ` ${className}` : ""
      }`}
    >
      {tag.emoji ? (
        <span aria-hidden className="mr-1">
          {tag.emoji}
        </span>
      ) : null}
      {tag.name}
    </Badge>
  );
}
