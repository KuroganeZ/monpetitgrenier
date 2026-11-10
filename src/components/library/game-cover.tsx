// Une boîte de jeu dans la ludothèque : la couverture d'abord, le reste
// en une ligne.
//
// Remplace, sur l'accueil, les grandes cartes qui ouvraient une fenêtre
// résumé : un toucher ouvre directement la fiche du jeu, sans étape
// intermédiaire. Trois par ligne au téléphone, comme une étagère vue de
// face.
//
// Les boîtes portent la signature des billets de soirée : contour d'encre
// et ombre portée nette, décalée. Au toucher, la boîte s'enfonce (l'ombre
// disparaît sous elle) ; au survol, elle se soulève. L'étiquette de statut
// est collée de travers, comme un autocollant de vide-grenier.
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
  /**
   * Cache le cœur des coups de cœur : dans la section « Les reliques
   * sacrées », chaque boîte le portait, et l'intertitre le dit déjà.
   */
  hideFavorite?: boolean;
  className?: string;
};

export function GameCover({
  game,
  playCount,
  neverPlayed,
  badge,
  hideFavorite = false,
  className,
}: Props) {
  const href = game.wishlist ? `/wishlist/${game.id}` : `/library/${game.id}`;
  const minutes = game.durationMax ?? game.durationMin;

  // Un seul statut par boîte, en haut à gauche ; les extensions en bas.
  // Fond plein et liseré couleur carte : lisible sur n'importe quelle
  // illustration.
  // Les extensions : un onglet d'encre posé droit en bas, pour ne pas
  // faire concurrence à l'autocollant du statut.
  const extensionTab =
    "absolute bottom-1.5 left-1.5 border-[1.5px] border-ink bg-card text-foreground shadow-[1.5px_1.5px_0_var(--color-ink)] dark:shadow-[1.5px_1.5px_0_black]";
  // Le statut, collé à la main : légèrement de travers, cerné d'encre,
  // avec sa petite ombre nette.
  const sticker =
    "absolute top-2 left-1.5 h-auto -rotate-3 border-[1.5px] border-ink px-1.5 py-0.5 shadow-[1.5px_1.5px_0_var(--color-ink)] dark:border-ink dark:shadow-[1.5px_1.5px_0_black]";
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
        "group flex min-w-0 select-none flex-col gap-2 rounded-lg outline-offset-4 [-webkit-touch-callout:none]",
        className,
      )}
    >
      {/* La boîte posée sur l'étagère : coins de 8 px, ombre d'encre, et
          soulevée au survol de la souris. */}
      <div
        data-select-box
        className={cn(
          "relative aspect-square max-w-full overflow-hidden rounded-md border-2 border-ink bg-muted",
          "shadow-[3px_3px_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 ease-glide",
          // Soulevée au survol (souris), enfoncée au toucher.
          "md:motion-safe:group-hover:-translate-x-0.5 md:motion-safe:group-hover:-translate-y-0.5 md:group-hover:shadow-[5px_5px_0_var(--color-ink)]",
          "motion-safe:group-active:translate-x-[3px] motion-safe:group-active:translate-y-[3px] group-active:shadow-none",
          // La nuit, l'encre se fond dans le sol : un liseré clair dessine
          // la boîte, l'ombre reste noire.
          "dark:border-foreground/25 dark:shadow-[3px_3px_0_black] md:dark:group-hover:shadow-[5px_5px_0_black]",
        )}
      >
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
          <Badge variant="wish" className={sticker}>
            <BookmarkPlus aria-hidden />
            Wishlist
          </Badge>
        ) : borrower ? (
          // Prêté : le statut qui compte, avant « À jouer » ou la dormance.
          // « Prêté » tient sur une boîte ; le prénom est pour le survol et
          // le lecteur d'écran.
          <Badge
            variant="lent"
            className={sticker}
            title={`Prêté à ${borrower}`}
          >
            <Handshake aria-hidden />
            <span aria-hidden>Prêté</span>
            <span className="sr-only">Prêté à {borrower}</span>
          </Badge>
        ) : badge ? (
          <Badge variant="toPlay" className={sticker}>
            <Hourglass aria-hidden />
            {badge}
          </Badge>
        ) : neverPlayed ? (
          // Jamais sorti de sa boîte : l'étiquette moutarde se repère d'un
          // coup d'œil. « À jouer » tient sur une boîte de téléphone ; le
          // lecteur d'écran garde le terme de l'app, « Jamais sorti ».
          <Badge
            variant="toPlay"
            className={sticker}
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
            className={extensionTab}
            aria-label={`${extensionCount} extension${extensionCount > 1 ? "s" : ""}`}
          >
            <Puzzle aria-hidden />
            {extensionCount}
          </Badge>
        ) : null}

        {/* Coup de cœur (5★), en bas à droite : le haut à droite est la
            case de la sélection multiple. On le repère d'un coup d'œil sur
            « À tester » et dans les tris autres que « Mes préférés ». */}
        {!hideFavorite &&
        !game.wishlist &&
        isFavorite(game.personalNote?.rating) ? (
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

      {/* Le nom en Fraunces, comme sur la tranche d'une boîte ; dessous,
          joueurs et durée, et le nombre de parties sur un jeton d'encre. */}
      <div className="min-w-0 space-y-1">
        <p className="line-clamp-2 font-heading text-[15px] leading-[1.15] font-bold text-balance">
          {game.name}
        </p>
        <p className="flex items-center justify-between gap-1 text-xs text-muted-foreground tabular-nums">
          <span className="truncate">
            {formatPlayers(game.minPlayers, game.maxPlayers)}
            {minutes ? ` · ${minutes}′` : ""}
          </span>
          {playCount > 0 ? (
            <span
              className="shrink-0 rounded-sm bg-ink px-1 text-[11px] leading-4 font-semibold text-ink-foreground dark:bg-foreground dark:text-background"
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
