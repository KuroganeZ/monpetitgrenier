// Une carte de jeu dans la ludothèque : la boîte, son nom, et l'essentiel
// en toutes lettres (« 2 à 4 joueurs », « 1 h à 1 h 30 », « Expert »).
//
// Avant, la boîte était seule, avec « 2–4 · 120′ » dessous : il fallait
// déchiffrer. La carte est claire dans les deux thèmes (couleurs `paper`
// de globals.css), comme une vraie carte posée sur la table. Son cadre
// reste léger : un liseré et une ombre légère.
//
// Un toucher ouvre directement la fiche du jeu. Au toucher, la carte
// s'enfonce (l'ombre disparaît sous elle) ; au survol, elle se soulève.
// L'étiquette de statut est collée de travers, comme un autocollant de
// vide-grenier.
//
// Server Component : un simple lien, aucun JavaScript.

import type { GameTypeCategory } from "@prisma/client";
import { formatRating, formatRatingValue } from "@/lib/rating";
import Link from "next/link";
import {
  Check,
  Clock,
  Dices,
  Handshake,
  Hourglass,
  Puzzle,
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
  extensions: { id: string }[];
  /** Prêt en cours (0 ou 1 élément) : la boîte n'est pas sur l'étagère. */
  loans?: { player: { name: string } }[];
  /** Ma note (1 à 10) : affichée sur 10 sur un jeton de papier. */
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
   * (« Mes coups de cœur »…) porte déjà la note de ses jeux.
   */
  hideRating?: boolean;
  ratingLabel?: string;
  /** Adresse de la fiche : par défaut celle du propriétaire. */
  href?: string;
  /**
   * La boîte vole jusqu'à la fiche (CoverFlight). Une seule boîte par jeu
   * et par page peut voler : à couper sur les étagères qui répètent un
   * jeu de la collection.
   */
  flight?: boolean;
  /** Commande propriétaire dans le coin de la couverture, sœur du lien. */
  cornerAction?: React.ReactNode;
  /** Dans un rayon de préparation, le statut partage la carte, pas une ligne extérieure. */
  showPlayedStatus?: boolean;
  /** Variante Catalogue A : composition dense et jaquette entière. */
  catalogue?: boolean;
  className?: string;
};

export function GameCover({
  game,
  playCount,
  neverPlayed,
  quietNeverPlayed = false,
  badge,
  hideRating = false,
  ratingLabel = "Ma note",
  href: hrefOverride,
  flight = true,
  cornerAction,
  showPlayedStatus = false,
  catalogue = false,
  className,
}: Props) {
  const href =
    hrefOverride ?? `/library/${game.id}`;
  const duration = formatDurationWords(game.durationMin, game.durationMax);
  const level = formatLevel(game.complexity);
  const rating = game.personalNote?.rating ?? null;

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

  const link = (
    <Link
      href={href}
      prefetch={href.startsWith("/l/") ? false : undefined}
      // Repère pour l'appui long (cf. CoverQuickActions), qui écoute la
      // grille entière plutôt que chaque carte.
      data-cover-id={game.id}
      // Nom annoncé par la sélection multiple (cf. LibrarySelection).
      data-cover-name={game.name}
      className={cn(
        // Pas de menu « aperçu du lien » d'iOS ni de sélection de texte
        // sous le doigt : l'appui long ouvre nos actions rapides.
        "group block min-w-0 select-none rounded-xl outline-offset-4 [-webkit-touch-callout:none]",
        cornerAction ? "h-full" : className,
      )}
    >
      {/* La carte : papier clair, liseré discret, ombre nette et pâle.
          Soulevée au survol (souris), enfoncée au toucher. */}
      <div
        data-select-box
        className={cn(
          "flex h-full flex-col border border-paper-edge bg-paper text-paper-foreground",
          catalogue ? "gap-2 rounded-lg p-1.5 pb-2" : "gap-2.5 rounded-2xl p-2 pb-3 sm:p-3.5",
          "shadow-[0_5px_16px_#1d23400b] transition-[translate,box-shadow] duration-200 ease-glide",
          "md:motion-safe:group-hover:-translate-y-1 md:group-hover:shadow-[0_10px_24px_#1d234020]",
          "motion-safe:group-active:translate-y-[3px] group-active:shadow-none",
        )}
      >
        <div data-game-cover-art className={cn("relative max-w-full overflow-hidden bg-paper-tint", catalogue ? "aspect-[10/7] rounded-md" : "aspect-square rounded-lg")} >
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

          {borrower ? (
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
            showPlayedStatus ? null : <span className="sr-only">Jamais sorti</span>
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
              droite est la case de la sélection multiple. La note
              sur 10, sans contour : le jeton cerné de
              noir pesait autant que la couverture. */}
          {!hideRating && rating != null ? (
            <span className="absolute right-1.5 bottom-1.5 flex h-6 items-center gap-1 rounded-full bg-paper px-2 text-xs font-bold text-paper-foreground shadow-sm tabular-nums">
              <span aria-hidden>{formatRating(rating)}</span>
              <span className="sr-only">
                {ratingLabel} : {formatRatingValue(rating)} sur 10
              </span>
            </span>
          ) : null}
        </div>

        {/* Le nom en capitales étroites ; dessous, l'essentiel en toutes
            lettres. Le niveau et le nombre de parties ferment la carte,
            alignés d'une carte à l'autre (mt-auto). */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1">
          <p className={cn("line-clamp-2 text-base leading-tight font-bold tracking-tight text-balance [overflow-wrap:anywhere]", !catalogue && "sm:text-lg", cornerAction && "min-h-[2.5em]")}>
            {game.name}
          </p>
          <ul className="space-y-0.5 text-xs leading-4 font-medium">
            <li className="flex items-center gap-1.5">
              <Users aria-hidden className="size-3.5 shrink-0 text-paper-accent" />
              <span className="truncate">
                {formatPlayersLong(game.minPlayers, game.maxPlayers)}
              </span>
            </li>
            {duration || cornerAction ? (
              <li className="flex items-center gap-1.5">
                <Clock aria-hidden className="size-3.5 shrink-0 text-paper-accent" />
                <span className={cn("truncate", !duration && "text-paper-muted")}>{duration ?? "Durée à renseigner"}</span>
              </li>
            ) : null}
          </ul>
          {/* Un seul tag, court : celui de la première catégorie (le type
              de jeu), puis « +N ». La teinte dit la catégorie. */}
          {cornerAction ? (
            <div className="min-h-6">
              {game.types && game.types.length > 0 && <TagList tags={game.types} max={1} size="sm" nowrap />}
            </div>
          ) : game.types && game.types.length > 0 ? (
            <TagList tags={game.types} max={1} size="sm" nowrap />
          ) : null}
          {showPlayedStatus && (
            <p className="text-xs leading-4 text-paper-muted">{neverPlayed ? "Jamais joué" : "Déjà joué"}</p>
          )}
          {level || playCount > 0 || cornerAction ? (
            <p className={cn("mt-auto flex items-center justify-between gap-1 pt-0.5 text-[11px] leading-4 font-bold", cornerAction && "min-h-7")}>
              {level ? (
                <span className="rounded-full bg-[#edeafa] px-2 py-1 text-[#403470]">
                  {level}
                </span>
              ) : (
                <span />
              )}
              {playCount > 0 ? (
                <span
                  // En moutarde : ce jeu est déjà sorti. Cerné d'encre
                  // comme les autres autocollants.
                  className="shrink-0 rounded-full bg-cherry px-2 py-1 text-white tabular-nums"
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

  // Le lien reste le geste par défaut. La commande est visuellement dans
  // la boîte, mais sœur du lien : aucun bouton imbriqué, ni navigation
  // ou appui long déclenchés lorsqu'on modifie ses intentions.
  if (!cornerAction) return link;
  return (
    <div data-game-card={game.id} className={cn("group relative min-w-0", className)}>
      {link}
      <div data-cover-action className={cn("pointer-events-none absolute z-10 transition-transform md:motion-safe:group-hover:-translate-y-1 motion-safe:group-active:translate-y-[3px]", catalogue ? "right-1.5 top-1.5" : "right-2 top-2 sm:right-3.5 sm:top-3.5")}>
        {cornerAction}
      </div>
    </div>
  );
}
