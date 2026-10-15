// Une boîte de jeu dans la ludothèque : la couverture d'abord, le reste
// en une ligne.
//
// Remplace, sur l'accueil, les grandes cartes qui ouvraient une fenêtre
// résumé : un toucher ouvre directement la fiche du jeu, sans étape
// intermédiaire. Trois par ligne au téléphone, comme une étagère vue de
// face.
//
// Server Component : un simple lien, aucun JavaScript.

import Link from "next/link";
import { Puzzle } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { formatPlayers } from "@/lib/format-game";
import { cn } from "@/lib/utils";

export type CoverGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number | null;
  durationMax: number | null;
  wishlist: boolean;
  extensions: { id: string }[];
};

type Props = {
  game: CoverGame;
  /** Nombre de parties enregistrées. */
  playCount: number;
  /** Jamais joué : le jeu porte une pastille « ! ». */
  neverPlayed: boolean;
  /**
   * Étiquette posée sur la couverture à la place de la pastille « ! »,
   * par exemple « 8 mois » sur l'étagère « À ressortir ».
   */
  badge?: string | null;
  className?: string;
};

export function GameCover({
  game,
  playCount,
  neverPlayed,
  badge,
  className,
}: Props) {
  const href = game.wishlist ? `/wishlist/${game.id}` : `/library/${game.id}`;
  const minutes = game.durationMax ?? game.durationMin;

  const label = game.wishlist ? "Wishlist" : badge ? badge : null;

  return (
    <Link
      href={href}
      // Repère pour l'appui long (cf. CoverQuickActions), qui écoute la
      // grille entière plutôt que chaque boîte.
      data-cover-id={game.id}
      className={cn(
        // Pas de menu « aperçu du lien » d'iOS ni de sélection de texte
        // sous le doigt : l'appui long ouvre nos actions rapides.
        "group flex min-w-0 select-none flex-col gap-1.5 rounded-lg outline-offset-4 [-webkit-touch-callout:none]",
        "transition-transform duration-150 motion-safe:active:scale-97",
        className,
      )}
    >
      <div className="relative aspect-square max-w-full overflow-hidden rounded-lg border-2 border-ink bg-muted dark:border-foreground/15">
        {game.imageUrl ?? game.thumbnailUrl ? (
          <GameImage
            imageUrl={game.imageUrl}
            thumbnailUrl={game.thumbnailUrl}
            // Largeur d'une boîte selon la grille de l'accueil (3 à 6
            // colonnes) ; l'étagère « À ressortir » est plus étroite.
            sizes="(min-width: 1024px) 180px, (min-width: 768px) 20vw, (min-width: 640px) 25vw, 34vw"
            className="transition-transform duration-300 md:group-hover:scale-105"
          />
        ) : (
          <GamePlaceholder name={game.name} className="size-full" />
        )}

        {label ? (
          <span
            className={cn(
              "absolute left-1.5 top-1.5 rounded-full px-1.5 py-px text-[10px] font-bold leading-4",
              game.wishlist
                ? "bg-violet-600 text-white"
                : "border border-ink bg-mustard-300 text-ink",
            )}
          >
            {label}
          </span>
        ) : neverPlayed ? (
          // Jamais sorti de sa boîte : une simple pastille, qui se repère
          // d'un coup d'œil sans masquer l'illustration.
          <span
            className="absolute left-1.5 top-1.5 flex size-5 items-center justify-center rounded-full border border-card bg-primary text-xs font-black leading-none text-primary-foreground shadow-xs"
            title="Jamais sorti"
          >
            <span aria-hidden>!</span>
            <span className="sr-only">Jamais sorti</span>
          </span>
        ) : null}

        {game.extensions.length > 0 ? (
          <span
            className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-card/90 px-1.5 py-px text-[10px] font-semibold text-foreground"
            aria-label={`${game.extensions.length} extension${game.extensions.length > 1 ? "s" : ""}`}
          >
            <Puzzle className="size-3" />
            {game.extensions.length}
          </span>
        ) : null}
      </div>

      <div className="min-w-0 space-y-0.5">
        <p className="line-clamp-2 text-[13px] font-semibold leading-tight">
          {game.name}
        </p>
        <p className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground tabular-nums">
          <span className="truncate">
            {formatPlayers(game.minPlayers, game.maxPlayers)}
            {minutes ? ` · ${minutes}′` : ""}
          </span>
          {playCount > 0 ? (
            <span
              className="shrink-0 font-semibold text-foreground"
              aria-label={`${playCount} partie${playCount > 1 ? "s" : ""}`}
            >
              ×{playCount}
            </span>
          ) : null}
        </p>
      </div>
    </Link>
  );
}
