// Badge pour afficher un tag de jeu — utilisé partout où on liste les
// tags d'un jeu (fiche, card, Dialog, soirée…).
//
// Affiche : emoji (si présent) + nom, avec couleur de fond, de texte et
// de liseré dépendants de la catégorie du tag (cf. lib/type-colors.ts).
//
// Variante `size` :
//   - "default" : taille standard, utilisée dans la page de gestion des
//     tags (cliquable, manipulable).
//   - "sm" : version compacte (padding réduit, texte de 12 px : le
//     plancher de lisibilité de l'app), utilisée partout où
//     les tags sont décoratifs (fiches, cards, dialogs). Évite de manger
//     l'espace visuel quand un jeu a 4-5 tags.

import type { GameTypeCategory } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { shortTagName } from "@/lib/tag-label";
import { typeColorClasses } from "@/lib/type-colors";

type Props = {
  tag: {
    name: string;
    category: GameTypeCategory;
    emoji: string | null;
  };
  /**
   * "default" pour les contextes où le tag est manipulable (page de
   * gestion). "sm" pour tous les contextes décoratifs (fiches/cards).
   * Par défaut "default" pour conserver le rendu historique sur les
   * usages non encore migrés.
   */
  size?: "default" | "sm";
  /**
   * Nom court (« Gestion de main » pour « Gestion de main / hand
   * management ») : sur une ligne de tableau ou une carte. Le nom complet
   * passe en infobulle. Cf. lib/tag-label.ts.
   */
  short?: boolean;
  className?: string;
};

export function TagBadge({ tag, size = "default", short = false, className }: Props) {
  const label = short ? shortTagName(tag.name) : tag.name;
  return (
    <Badge
      variant="secondary"
      title={label !== tag.name ? tag.name : undefined}
      className={cn(
        "font-normal",
        typeColorClasses(tag.category),
        size === "sm" && "px-1.5 py-0 text-xs leading-4",
        className,
      )}
    >
      {tag.emoji ? (
        <span
          aria-hidden
          className={cn(size === "sm" ? "mr-0.5" : "mr-1")}
        >
          {tag.emoji}
        </span>
      ) : null}
      {/* Dans son propre élément : c'est lui qui se coupe proprement
          (« … ») quand la place manque, pas l'emoji. */}
      <span className="min-w-0 truncate">{label}</span>
    </Badge>
  );
}
