// Hero de la fiche jeu : la boîte en grand dans son cadre de papier, le
// nom en capitales géantes, puis statuts, pitch, ligne mémoire, actions
// principales et badges de rebond. Tout est aligné à gauche, comme une
// affiche ; l'ancien fond flouté et le texte centré ont disparu.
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
  Handshake,
  Puzzle,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CoverArrival } from "@/components/game/cover-arrival";
import { CoverFlight } from "@/components/game/cover-flight";
import { GameImage } from "@/components/game/game-image";
import { PlayedStamp } from "@/components/game/played-stamp";
import { Odometer } from "@/components/shared/odometer";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TagBadge } from "@/components/game/tag-badge";
import { formatPrice } from "@/lib/format-game";
import { isFavorite } from "@/lib/rating";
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
  // Jamais sorti : ni partie au journal, ni « déjà joué avant ». Sans
  // objet pour un jeu de la wishlist, qu'on n'a pas encore.
  const neverPlayed = !game.wishlist && totalPlayed === 0 && !game.playedBefore;
  // Envie : sa priorité et le prix repéré, choses du propriétaire.
  const wishPriority = game.wishlist ? game.personalNote?.wishPriority : null;
  const wishPrice = game.wishlist ? game.personalNote?.priceCents : null;
  // Prêt en cours : affaire du propriétaire, pas des invités.
  const loan = showLibraryLinks ? game.loans[0] : undefined;
  const coverSrc = game.imageUrl ?? game.thumbnailUrl;
  // Via l'optimiseur : l'original BGG pèse souvent 1 à 3 Mo.
  const coverSizes = "(min-width: 640px) 288px, 256px";
  // Coup de cœur (5 étoiles) : ma note, donc jamais côté invité.
  const favorite =
    showLibraryLinks &&
    !game.wishlist &&
    isFavorite(game.personalNote?.rating);

  return (
    // Arrivée sur la fiche : la boîte se pose (animate-cover-in), puis
    // l'identité monte juste après. Le reste de la fiche suit en cascade
    // (cf. GameDetailView).
    <section className="relative">
      {actionsSlot}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
        {/* La boîte entière, carrée, sans rogner une boîte en largeur,
            dans le même cadre de papier que les cartes de la ludothèque.
            Elle laisse à sa droite la place du menu « ⋯ ». */}
        <CoverArrival gameId={game.id} className="relative w-64 max-w-[calc(100%-3.5rem)] shrink-0 sm:w-72">
          <div className="rounded-2xl border border-paper-edge bg-paper p-2 shadow-[0_4px_0_var(--paper-shadow)]">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-tint">
              <PlayedStamp gameId={game.id} gameName={game.name} totalPlayed={totalPlayed} />
              {/* Arrivée en vol depuis la ludothèque (CoverFlight). */}
              <CoverFlight gameId={game.id}>
                <div className="absolute inset-0">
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
              </CoverFlight>
            </div>
          </div>
          {favorite ? (
            // Collé de travers et débordant du cadre, comme une étiquette
            // de vidéoclub.
            <span className="absolute top-5 -left-2 -rotate-[4deg] bg-mustard-300 px-2.5 py-1 font-heading text-sm font-extrabold tracking-wide text-paper-foreground shadow-sm">
              Coup de cœur
            </span>
          ) : null}
        </CoverArrival>
        {/* Identité */}
        <div className="animate-arrive min-w-0 flex-1 space-y-3 [animation-delay:180ms]">
          <div className="space-y-1.5">
            <h1 className="text-display">{game.name}</h1>
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground">
                {game.designer ? <>de {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}
          </div>
          {/* Statuts : une étiquette par fait, icône + libellé. */}
          {(showLibraryLinks && game.wishlist) ||
          loan ||
          neverPlayed ||
          game.parentGame ||
          game.extensions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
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
            <p className="text-lg italic leading-snug text-foreground/80">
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
              className="inline-flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <Trophy className="size-4 text-mustard-600" />
              Joué <Odometer value={totalPlayed} /> fois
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
              className="inline-flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <Trophy className="size-4 text-mustard-600" />
              Déjà joué, avant le journal
            </Link>
          ) : null}

          {primaryActions ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {primaryActions}
            </div>
          ) : null}
          {/* Badges : tags (cliquables → ludothèque filtrée),
              chips de rebond (joueurs / durée), source. Les chips de rebond
              disent « Autres jeux… » : sans ça, elles semblaient répéter
              la bande de chiffres juste en dessous. La fiche devient
              un point de départ, pas un cul-de-sac. */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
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
            {/* La fiche BGG est dans la fiche étiquetée, ligne « BoardGameGeek ». */}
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
