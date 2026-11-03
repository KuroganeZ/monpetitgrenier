// Une boîte de jeu dans la ludothèque : la couverture d'abord, le reste
// en une ligne.
//
// Remplace, sur l'accueil, les grandes cartes qui ouvraient une fenêtre
// résumé : un toucher ouvre directement la fiche du jeu, sans étape
// intermédiaire. Trois par ligne au téléphone, comme une étagère vue de
// face.
//
// Server Component : un simple lien, aucun JavaScript.

import { isFavorite } from "@/lib/rating";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Dices,
  Handshake,
  Heart,
  Hourglass,
  Puzzle,
} from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { Badge } from "@/components/ui/badge";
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
  /** Prêt en cours (0 ou 1 élément) : la boîte n'est pas sur l'étagère. */
  loans?: { player: { name: string } }[];
  /** Ma note : un 5★ porte le cœur vermillon. */
  personalNote?: { rating: number | null } | null;
};

type Props = {
  game: CoverGame;
  /** Nombre de parties enregistrées. */
  playCount: number;
  /** Jamais joué : le jeu porte l'étiquette « À jouer ». */
  neverPlayed: boolean;
  /**
   * Étiquette posée sur la couverture à la place de « À jouer », par
   * exemple « 8 mois » sur l'étagère « À tester ».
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

  // Un seul statut par boîte, en haut à gauche ; les extensions en bas.
  // Fond plein et liseré couleur carte : lisible sur n'importe quelle
  // illustration.
  const onCover = "absolute left-1.5 shadow-xs ring-1 ring-card";
  const extensionCount = game.extensions.length;
  const borrower = game.loans?.[0]?.player.name;

  return (
    <Link
      href={href}
      // Repère pour l'appui long (cf. CoverQuickActions), qui écoute la
      // grille entière plutôt que chaque boîte.
      data-cover-id={game.id}
      // Nom annoncé par la sélection multiple (cf. LibrarySelection).
      data-cover-name={game.name}
      className={cn(
        // Pas de menu « aperçu du lien » d'iOS ni de sélection de texte
        // sous le doigt : l'appui long ouvre nos actions rapides.
        "group flex min-w-0 select-none flex-col gap-1.5 rounded-lg outline-offset-4 [-webkit-touch-callout:none]",
        "transition-transform duration-150 motion-safe:active:scale-97",
        className,
      )}
    >
      {/* La boîte posée sur l'étagère : coins de 8 px, ombre d'encre, et
          soulevée au survol de la souris. */}
      <div data-select-box className="relative aspect-square max-w-full overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10 transition-[translate,box-shadow] duration-200 ease-glide md:group-hover:shadow-lift md:motion-safe:group-hover:-translate-y-0.5">
        {/* Pastille de la sélection multiple : cachée hors sélection,
            remplie quand le jeu est choisi (styles posés par
            LibrarySelection). En haut à droite, loin du statut. */}
        <span
          data-select-mark
          aria-hidden
          className="absolute right-1.5 top-1.5 z-10 hidden size-6 items-center justify-center rounded-full border-2 border-card bg-background/85 shadow-xs"
        >
          <Check className="size-4 opacity-0" strokeWidth={3} />
        </span>
        {game.imageUrl ?? game.thumbnailUrl ? (
          <GameImage
            imageUrl={game.imageUrl}
            thumbnailUrl={game.thumbnailUrl}
            // Largeur d'une boîte selon la grille de l'accueil (3 à 6
            // colonnes) ; l'étagère « À tester » est plus étroite.
            sizes="(min-width: 1024px) 180px, (min-width: 768px) 20vw, (min-width: 640px) 25vw, 34vw"
            // Les boîtes en largeur gardaient leur titre rogné.
            fit="contain"
          />
        ) : (
          <GamePlaceholder name={game.name} className="size-full" />
        )}

        {game.wishlist ? (
          <Badge variant="wish" className={cn(onCover, "top-1.5")}>
            <BookmarkPlus aria-hidden />
            Wishlist
          </Badge>
        ) : borrower ? (
          // Prêté : le statut qui compte, avant « À jouer » ou la dormance.
          // « Prêté » tient sur une boîte ; le prénom est pour le survol et
          // le lecteur d'écran.
          <Badge
            variant="lent"
            className={cn(onCover, "top-1.5")}
            title={`Prêté à ${borrower}`}
          >
            <Handshake aria-hidden />
            <span aria-hidden>Prêté</span>
            <span className="sr-only">Prêté à {borrower}</span>
          </Badge>
        ) : badge ? (
          <Badge variant="toPlay" className={cn(onCover, "top-1.5")}>
            <Hourglass aria-hidden />
            {badge}
          </Badge>
        ) : neverPlayed ? (
          // Jamais sorti de sa boîte : l'étiquette moutarde se repère d'un
          // coup d'œil. « À jouer » tient sur une boîte de téléphone ; le
          // lecteur d'écran garde le terme de l'app, « Jamais sorti ».
          <Badge
            variant="toPlay"
            className={cn(onCover, "top-1.5")}
            title="Jamais sorti"
          >
            <Dices aria-hidden />
            <span aria-hidden>À jouer</span>
            <span className="sr-only">Jamais sorti</span>
          </Badge>
        ) : null}

        {extensionCount > 0 ? (
          <Badge
            variant="extension"
            className={cn(onCover, "bottom-1.5")}
            aria-label={`${extensionCount} extension${extensionCount > 1 ? "s" : ""}`}
          >
            <Puzzle aria-hidden />
            {extensionCount}
          </Badge>
        ) : null}

        {/* Coup de cœur (5★), en bas à droite : le haut à droite est la
            case de la sélection multiple. On le repère d'un coup d'œil sur
            « À tester » et dans les tris autres que « Mes préférés ». */}
        {!game.wishlist && isFavorite(game.personalNote?.rating) ? (
          <Badge
            variant="favorite"
            // Aplat vermillon plein, comme l'aplat moutarde de « À jouer » :
            // la variante pâle se perdait sur les couvertures rosées.
            className="absolute right-1.5 bottom-1.5 bg-vermillon-600 px-1.5 text-white shadow-xs ring-1 ring-card dark:bg-vermillon-500 dark:text-white"
            title="Coup de cœur"
          >
            <Heart aria-hidden className="fill-current" />
            <span className="sr-only">Coup de cœur</span>
          </Badge>
        ) : null}
      </div>

      <div className="min-w-0 space-y-0.5">
        <p className="line-clamp-2 text-[13px] font-semibold leading-tight">
          {game.name}
        </p>
        <p className="flex items-center justify-between gap-1 text-xs text-muted-foreground tabular-nums">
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
