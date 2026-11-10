// Hero de la fiche jeu : image floutée en fond, boîte nette, titre,
// statuts, pitch, ligne mémoire, actions principales, badges de rebond.
//
// Reste TOUJOURS visible, quel que soit l'onglet actif : c'est la réponse
// à « je suis sur quel jeu ? ». Changer d'onglet sans repère d'identité
// désoriente, surtout sur mobile.
//
// `actionsSlot` reçoit le menu « ⋯ » plutôt que les Server Actions elles-
// mêmes : ce composant sera réutilisé par la fiche invité, qui n'a aucune
// action. Un slot vide vaut mieux qu'un drapeau readOnly à propager.

import Link from "next/link";
import {
  BookmarkPlus,
  Clock,
  Dices,
  ThumbsUp,
  ExternalLink,
  Handshake,
  Puzzle,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TagBadge } from "@/components/game/tag-badge";
import { formatBestPlayers, formatPrice } from "@/lib/format-game";
import { formatLoanAge, loanAge } from "@/lib/loans";
import { WISH_PRIORITY_LABELS } from "@/lib/wishes";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
  /** Pitch de l'aide de jeu, affiché en exergue. */
  pitch: string | null;
  /** Nombre total de parties (0 = la ligne mémoire est masquée). */
  totalPlayed: number;
  /** « il y a 3 jours » — déjà formaté par l'appelant. */
  lastPlayedAgo: string | null;
  /** Prénom du dernier vainqueur, si connu. */
  lastWinner: string | null;
  /** Destination de la ligne mémoire (onglet « Nos parties »). */
  historyHref: string;
  /** Menu « ⋯ ». Omis côté invité. */
  actionsSlot?: React.ReactNode;
  /**
   * Actions principales, sous l'identité (« Noter une partie », « Je
   * l'ai ! »). Visibles sans défiler, sans barre fixée qui s'empilerait
   * sur la barre de navigation du téléphone. Omises côté invité.
   */
  primaryActions?: React.ReactNode;
  /**
   * Affiche les liens de rebond vers la bibliothèque (tags, joueurs,
   * durée) et le badge wishlist. Faux côté invité : ces liens mènent à
   * des pages protégées, et le statut wishlist est une info de gestion.
   */
  showLibraryLinks?: boolean;
};

export function GameDetailHero({
  game,
  pitch,
  totalPlayed,
  lastPlayedAgo,
  lastWinner,
  historyHref,
  actionsSlot,
  primaryActions,
  showLibraryLinks = true,
}: Props) {
  const idealAt = formatBestPlayers(game.bestPlayers);
  // Jamais sorti : ni partie au journal, ni « déjà joué avant ». Sans
  // objet pour un jeu de la wishlist, qu'on n'a pas encore.
  const neverPlayed = !game.wishlist && totalPlayed === 0 && !game.playedBefore;
  // Envie : sa priorité et le prix repéré, choses du propriétaire.
  const wishPriority = game.wishlist ? game.personalNote?.wishPriority : null;
  const wishPrice = game.wishlist ? game.personalNote?.priceCents : null;
  // Prêt en cours : affaire du propriétaire, pas des invités.
  const loan = showLibraryLinks ? game.loans[0] : undefined;
  const coverSrc = game.imageUrl ?? game.thumbnailUrl;
  // Même `sizes` pour le fond flou et la boîte nette : une seule image
  // téléchargée, via l'optimiseur (l'original BGG pèse souvent 1 à 3 Mo).
  const coverSizes = "(min-width: 640px) 224px, 176px";

  return (
    <section className="animate-fade-up relative -mx-4 overflow-hidden border-y bg-muted sm:mx-0 sm:rounded-2xl sm:border">
      {/* Fond : la même image floutée + dégradé vers le fond de page —
          immersif sans nuire à la lisibilité du texte. */}
      {coverSrc ? (
        <GameImage
          imageUrl={game.imageUrl}
          thumbnailUrl={game.thumbnailUrl}
          sizes={coverSizes}
          className="scale-110 opacity-40 blur-2xl"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />
      {actionsSlot}
      <div className="relative flex flex-col items-center gap-5 p-5 pt-12 sm:flex-row sm:items-end sm:gap-8 sm:p-8 sm:pt-14">
        {/* La boîte entière, posée comme sur l'étagère : carrée, sans
            rogner une boîte en largeur (l'ancien cadre 4:3 coupait son
            titre). */}
        <div className="relative aspect-square w-44 max-w-full shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10 sm:w-56">
          {coverSrc ? (
            <GameImage
              imageUrl={game.imageUrl}
              thumbnailUrl={game.thumbnailUrl}
              sizes={coverSizes}
              fit="contain"
            />
          ) : (
            <GamePlaceholder name={game.name} className="size-full" />
          )}
        </div>
        {/* Identité */}
        <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
          <h1 className="text-display font-semibold tracking-tight">
            {game.name}
          </h1>
          {/* Statuts : une étiquette par fait, icône + libellé. */}
          {(showLibraryLinks && game.wishlist) ||
          loan ||
          neverPlayed ||
          game.parentGame ||
          game.extensions.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
              {showLibraryLinks && game.wishlist ? (
                <Badge variant="wish">
                  <BookmarkPlus aria-hidden />
                  Wishlist
                  {wishPriority
                    ? ` · ${WISH_PRIORITY_LABELS[wishPriority]}`
                    : null}
                </Badge>
              ) : null}
              {showLibraryLinks && wishPrice != null ? (
                <Badge variant="outline" className="rounded-sm tabular-nums">
                  Prix repéré ~{formatPrice(wishPrice)}
                </Badge>
              ) : null}
              {loan ? (
                <Badge variant="lent">
                  <Handshake aria-hidden />
                  Prêté à {loan.player.name} ·{" "}
                  {formatLoanAge(loanAge(loan.lentAt).days)}
                </Badge>
              ) : null}
              {neverPlayed ? (
                <Badge variant="toPlay">
                  <Dices aria-hidden />
                  Jamais sorti
                </Badge>
              ) : null}
              {game.parentGame ? (
                showLibraryLinks ? (
                  <Link
                    href={
                      game.parentGame.wishlist
                        ? `/wishlist/${game.parentGame.id}`
                        : `/library/${game.parentGame.id}`
                    }
                    className="rounded-sm transition hover:opacity-80"
                  >
                    <Badge variant="extension">
                      <Puzzle aria-hidden />
                      Extension de {game.parentGame.name}
                    </Badge>
                  </Link>
                ) : (
                  <Badge variant="extension">
                    <Puzzle aria-hidden />
                    Extension de {game.parentGame.name}
                  </Badge>
                )
              ) : null}
              {game.extensions.length > 0 ? (
                <Badge variant="extension">
                  <Puzzle aria-hidden />
                  {game.extensions.length} extension
                  {game.extensions.length > 1 ? "s" : ""}
                </Badge>
              ) : null}
            </div>
          ) : null}

          {/* Pitch de l'aide en exergue — la phrase qui donne envie. */}
          {pitch ? (
            <p className="font-heading text-lg italic leading-snug text-foreground/80">
              « {pitch} »
            </p>
          ) : null}

          {/* Mémoire : joué N fois · dernière il y a X — vainqueur Y.
              Raccourci vers l'onglet « Nos parties ». scroll={false} :
              on change de panneau, pas de position. */}
          {totalPlayed > 0 ? (
            <Link
              href={historyHref}
              scroll={false}
              className="inline-flex flex-wrap items-center justify-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:justify-start"
            >
              <Trophy className="size-4 text-mustard-600" />
              Joué {totalPlayed} fois
              {lastPlayedAgo ? <> · dernière {lastPlayedAgo}</> : null}
              {lastWinner ? (
                <>
                  {" "}
                  — vainqueur{" "}
                  <span className="font-medium text-foreground">
                    {lastWinner}
                  </span>
                </>
              ) : null}
            </Link>
          ) : game.playedBefore ? (
            <Link
              href={historyHref}
              scroll={false}
              className="inline-flex flex-wrap items-center justify-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:justify-start"
            >
              <Trophy className="size-4 text-mustard-600" />
              Déjà joué, avant le journal
            </Link>
          ) : null}

          {game.publisher || game.designer ? (
            <p className="text-sm text-muted-foreground">
              {game.designer ? <>par {game.designer}</> : null}
              {game.designer && game.publisher ? " · " : null}
              {game.publisher ? <>{game.publisher}</> : null}
            </p>
          ) : null}

          {primaryActions ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
              {primaryActions}
            </div>
          ) : null}
          {/* Badges : tags (cliquables → ludothèque filtrée),
              chips de rebond (joueurs / durée), source. Les chips de rebond
              disent « Autres jeux… » : sans ça, elles semblaient répéter
              la bande de chiffres juste en dessous. La fiche devient
              un point de départ, pas un cul-de-sac. */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
            {game.types.map((t) =>
              showLibraryLinks ? (
                <Link
                  key={t.id}
                  href={`/?tags=${t.id}`}
                  title={`Voir les jeux « ${t.name} »`}
                  className="rounded-full transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <TagBadge tag={t} size="sm" />
                </Link>
              ) : (
                <TagBadge key={t.id} tag={t} size="sm" />
              ),
            )}
            {showLibraryLinks ? (
              <>
                <Link
                  href={`/?players=${game.maxPlayers}`}
                  title={`Voir les jeux jouables à ${game.maxPlayers}`}
                  className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Users className="size-3" />
                  Autres jeux à {game.maxPlayers}
                </Link>
                {idealAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground">
                    <ThumbsUp className="size-3" aria-hidden />
                    Idéal à {idealAt}
                  </span>
                ) : null}
                {game.durationMax != null || game.durationMin != null
                  ? (() => {
                      const d = game.durationMax ?? game.durationMin!;
                      const bucket =
                        [15, 30, 45, 60, 90, 120].find((b) => b >= d) ?? 120;
                      return (
                        <Link
                          href={`/?maxDuration=${bucket}`}
                          title={`Voir les jeux en ${bucket} min ou moins`}
                          className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        >
                          <Clock className="size-3" />
                          Autres en {bucket} min max
                        </Link>
                      );
                    })()
                  : null}
              </>
            ) : null}
            {game.source === "BGG" && game.bggId ? (
              <a
                href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                BGG
                <ExternalLink className="size-3" />
              </a>
            ) : null}
            {showLibraryLinks && game.source === "MANUAL" ? (
              <Badge variant="outline" className="font-normal">
                Saisie manuelle
              </Badge>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
