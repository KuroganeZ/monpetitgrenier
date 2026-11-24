// Une carte de jeu dans la ludothèque : la boîte, son nom, et l'essentiel
// en toutes lettres (« 2 à 4 joueurs », « 1 h à 1 h 30 », « Expert »).
//
// Avant, la boîte était seule, avec « 2–4 · 120′ » dessous : il fallait
// déchiffrer. La carte est claire dans les deux thèmes (couleurs `paper`
// de globals.css), comme une vraie carte posée sur la table. Son cadre
// reste léger : un liseré et une ombre nette, très diluée.
//
// Un toucher ouvre directement la fiche du jeu. Au toucher, la carte
// s'enfonce (l'ombre disparaît sous elle) ; au survol, elle se soulève.
// L'étiquette de statut est collée de travers, comme un autocollant de
// vide-grenier.
//
// Server Component : un simple lien, aucun JavaScript.

import type { GameTypeCategory } from "@prisma/client";
import { formatStars } from "@/lib/rating";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Clock,
  Dices,
  Handshake,
  Hourglass,
  Puzzle,
  Star,
  Users,
} from "lucide-react";
import { CoverFlight } from "@/components/game/cover-flight";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TagList } from "@/components/game/tag-list";
import { Badge } from "@/components/ui/badge";
import {
  formatDurationWords,
  formatLevel,
  formatPlayersLong,
} from "@/lib/format-game";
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
  /** Complexité BGG (1 à 5) : donne le niveau, « Léger » à « Expert ». */
  complexity: number | null;
  wishlist: boolean;
  extensions: { id: string }[];
  /** Prêt en cours (0 ou 1 élément) : la boîte n'est pas sur l'étagère. */
  loans?: { player: { name: string } }[];
  /** Ma note (1 à 10) : affichée en étoiles sur un jeton de papier. */
  personalNote?: { rating: number | null } | null;
  /** Les tags du jeu : le premier s'affiche en pied de carte. */
  types?: {
    id: string;
    name: string;
    category: GameTypeCategory;
    emoji: string | null;
  }[];
};

type Props = {
  game: CoverGame;
  /** Nombre de parties enregistrées. */
  playCount: number;
  /** Jamais joué : le jeu porte l'étiquette « À jouer ». */
  neverPlayed: boolean;
  /**
   * Jamais joué, mais sans autocollant : l'information reste pour le
   * lecteur d'écran. Dans la collection, où presque toutes les boîtes le
   * porteraient, c'est l'absence du compteur de parties qui le dit.
   */
  quietNeverPlayed?: boolean;
  /**
   * Étiquette posée sur la couverture à la place de « À jouer », par
   * exemple « 8 mois » sur l'étagère « À tester ».
   */
  badge?: string | null;
  /**
   * Cache le jeton de note : dans le tri par note, chaque section
   * (« Les reliques sacrées »…) porte déjà la note de ses jeux.
   */
  hideRating?: boolean;
  /** Adresse de la fiche : par défaut celle du propriétaire. */
  href?: string;
  /**
   * La boîte vole jusqu'à la fiche (CoverFlight). Une seule boîte par jeu
   * et par page peut voler : à couper sur les étagères qui répètent un
   * jeu de la collection.
   */
  flight?: boolean;
  className?: string;
};

export function GameCover({
  game,
  playCount,
  neverPlayed,
  quietNeverPlayed = false,
  badge,
  hideRating = false,
  href: hrefOverride,
  flight = true,
  className,
}: Props) {
  const href =
    hrefOverride ?? (game.wishlist ? `/wishlist/${game.id}` : `/library/${game.id}`);
  const duration = formatDurationWords(game.durationMin, game.durationMax);
  const level = formatLevel(game.complexity);
  const rating = game.wishlist ? null : (game.personalNote?.rating ?? null);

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
  const cover =
    game.imageUrl ?? game.thumbnailUrl ? (
      <GameImage
        imageUrl={game.imageUrl}
        thumbnailUrl={game.thumbnailUrl}
        // Largeur d'une carte selon la grille de l'accueil (2 à 6
        // colonnes) ; l'étagère « À tester » est plus étroite.
        sizes="(min-width: 1024px) 200px, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
        // Les boîtes en largeur gardaient leur titre rogné.
        fit="contain"
      />
    ) : (
      <GamePlaceholder name={game.name} className="size-full" />
    );

  return (
    <Link
      href={href}
      // Repère pour l'appui long (cf. CoverQuickActions), qui écoute la
      // grille entière plutôt que chaque carte.
      data-cover-id={game.id}
      // Nom annoncé par la sélection multiple (cf. LibrarySelection).
      data-cover-name={game.name}
      className={cn(
        // Pas de menu « aperçu du lien » d'iOS ni de sélection de texte
        // sous le doigt : l'appui long ouvre nos actions rapides.
        "group block min-w-0 select-none rounded-xl outline-offset-4 [-webkit-touch-callout:none]",
        className,
      )}
    >
      {/* La carte : papier clair, liseré discret, ombre nette et pâle.
          Soulevée au survol (souris), enfoncée au toucher. */}
      <div
        data-select-box
        className={cn(
          "flex h-full flex-col gap-2 rounded-xl border border-paper-edge bg-paper p-1.5 pb-2.5 text-paper-foreground",
          "shadow-[0_3px_0_var(--paper-shadow)] transition-[translate,box-shadow] duration-150 ease-glide",
          "md:motion-safe:group-hover:-translate-y-0.5 md:group-hover:shadow-[0_5px_0_var(--paper-shadow)]",
          "motion-safe:group-active:translate-y-[3px] group-active:shadow-none",
        )}
      >
        <div className="relative aspect-square max-w-full overflow-hidden rounded-lg bg-paper-tint">
          {/* Pastille de la sélection multiple : cachée hors sélection,
              remplie quand le jeu est choisi (styles posés par
              LibrarySelection). En haut à droite, loin du statut. */}
          <span
            data-select-mark
            aria-hidden
            className="absolute right-1.5 top-1.5 z-10 hidden size-6 items-center justify-center rounded-full border-2 border-paper bg-paper/85 text-paper-foreground shadow-xs"
          >
            <Check className="size-4 opacity-0" strokeWidth={3} />
          </span>
          {/* La boîte vole jusqu'à la fiche au toucher (CoverFlight). */}
          {flight ? (
            <CoverFlight gameId={game.id}>
              <div className="absolute inset-0">{cover}</div>
            </CoverFlight>
          ) : (
            cover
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
          ) : neverPlayed && quietNeverPlayed ? (
            <span className="sr-only">Jamais sorti</span>
          ) : neverPlayed ? (
            // Jamais sorti de sa boîte : l'étiquette moutarde se repère d'un
            // coup d'œil. « À jouer » tient sur une boîte de téléphone ; le
            // lecteur d'écran garde le terme de l'app, « Jamais sorti ».
            <Badge variant="toPlay" className={sticker} title="Jamais sorti">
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

          {/* Ma note, sur un jeton de papier, en bas à droite : le haut à
              droite est la case de la sélection multiple. Une étoile
              moutarde et le chiffre, sans contour : le jeton cerné de
              noir pesait autant que la couverture. */}
          {!hideRating && rating != null ? (
            <span className="absolute right-1.5 bottom-1.5 flex h-6 items-center gap-1 rounded-full bg-paper px-2 text-xs font-bold text-paper-foreground shadow-sm tabular-nums">
              <Star
                aria-hidden
                className="size-3 fill-mustard-400 text-mustard-500"
              />
              <span aria-hidden>{formatStars(rating)}</span>
              <span className="sr-only">
                Ma note : {formatStars(rating)} sur 5
              </span>
            </span>
          ) : null}
        </div>

        {/* Le nom en capitales étroites ; dessous, l'essentiel en toutes
            lettres. Le niveau et le nombre de parties ferment la carte,
            alignés d'une carte à l'autre (mt-auto). */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1">
          <p className="line-clamp-2 font-heading text-[17px] leading-[1.1] font-extrabold normal-case text-balance">
            {game.name}
          </p>
          <ul className="space-y-0.5 text-xs leading-4 font-medium">
            <li className="flex items-center gap-1.5">
              <Users aria-hidden className="size-3.5 shrink-0 text-paper-accent" />
              <span className="truncate">
                {formatPlayersLong(game.minPlayers, game.maxPlayers)}
              </span>
            </li>
            {duration ? (
              <li className="flex items-center gap-1.5">
                <Clock aria-hidden className="size-3.5 shrink-0 text-paper-accent" />
                <span className="truncate">{duration}</span>
              </li>
            ) : null}
          </ul>
          {/* Un seul tag, court : celui de la première catégorie (le type
              de jeu), puis « +N ». La teinte dit la catégorie. */}
          {game.types && game.types.length > 0 ? (
            <TagList tags={game.types} max={1} size="sm" nowrap />
          ) : null}
          {level || playCount > 0 ? (
            <p className="mt-auto flex items-center justify-between gap-1 pt-0.5 text-[11px] leading-4 font-bold">
              {level ? (
                <span className="rounded-md bg-paper-tint px-1.5 py-0.5">
                  {level}
                </span>
              ) : (
                <span />
              )}
              {playCount > 0 ? (
                <span
                  // En moutarde : ce jeu est déjà sorti. Cerné d'encre
                  // comme les autres autocollants.
                  className="shrink-0 rounded-sm border border-ink bg-mustard-300 px-1 text-ink tabular-nums"
                  aria-label={`${playCount} partie${playCount > 1 ? "s" : ""}`}
                >
                  ×{playCount}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
