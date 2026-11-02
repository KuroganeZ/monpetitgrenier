// Vignette d'une boîte dans les listes : la jaquette entière (contain),
// ou les initiales du jeu quand il n'a pas d'image. Même cadre que les
// résultats de « Ce soir ? ».

import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { cn } from "@/lib/utils";

type Props = {
  game: { name: string; imageUrl: string | null; thumbnailUrl: string | null };
  /** Côté en pixels, pour `sizes` (la classe de taille suit). */
  px: 40 | 56;
  /** Boîte désirée, pas encore sur l'étagère : cadre en pointillé. */
  missing?: boolean;
};

export function BoxThumb({ game, px, missing = false }: Props) {
  return (
    <span
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md bg-muted",
        px === 56 ? "size-14" : "size-10",
        missing
          ? "border-2 border-dashed border-field opacity-80"
          : "shadow-box ring-1 ring-foreground/10",
      )}
    >
      {(game.imageUrl ?? game.thumbnailUrl) ? (
        <GameImage
          imageUrl={game.imageUrl}
          thumbnailUrl={game.thumbnailUrl}
          sizes={`${px}px`}
          fit="contain"
        />
      ) : (
        <GamePlaceholder name={game.name} size="sm" className="size-full" />
      )}
    </span>
  );
}
