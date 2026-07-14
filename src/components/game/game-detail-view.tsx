// Vue détaillée d'un jeu — partagée entre /library/[id] et /wishlist/[id].
//
// Layout type "page produit" :
//   - Hero : image (ratio 4:3) + titre/badges/actions
//   - Stats cards : joueurs, durée, complexité, âge — chaque stat dans une
//     mini card avec icône colorée
//   - Contenu : description et notes personnelles côte à côte sur desktop
//
// La fiche est identique pour un jeu en collection ou en wishlist. Seuls
// changent le lien de retour et la destination après suppression — passés
// en prop par la page hôte.

import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  Baby,
  BookOpen,
  Bookmark,
  Clock,
  Dices,
  Edit,
  ExternalLink,
  History,
  PenLine,
  Puzzle,
  Star,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { TagBadge } from "@/components/game/tag-badge";
import {
  DeleteGameDialog,
  type DeleteGameAction,
} from "@/components/game/delete-game-dialog";
import {
  ExtensionsSection,
  type LinkExtensionAction,
  type LinkableGame,
  type UnlinkExtensionAction,
} from "@/components/game/extensions-section";
import { GamePlayHistory } from "@/components/game/game-play-history";
import { StatCard } from "@/components/game/stat-card";
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";
import {
  formatDuration,
  formatPlayers,
  formatPlayersLong,
} from "@/lib/format-game";
import type {
  GamePlaySession,
  GamePlayStats,
  GameWithNote,
} from "@/server/games";

type Props = {
  game: GameWithNote;
  /**
   * Stats agrégées sur les parties (total, moyenne note, dernière partie).
   * `playStats.totalPlayed` sert aussi pour l'indicateur "Joué N fois".
   */
  playStats: GamePlayStats;
  /** Historique chronologique inverse des parties (≤10 entrées). */
  playHistory: GamePlaySession[];
  /** Lien de retour ("Retour à la bibliothèque" / "Retour à la wishlist"). */
  backHref: string;
  backLabel: string;
  /** Action de suppression — délégué à la page hôte. */
  deleteAction: DeleteGameAction;
  /**
   * Destination après suppression. /library pour la bibliothèque,
   * /wishlist pour la wishlist.
   */
  redirectAfterDelete: string;
  /**
   * Action de bascule wishlist ↔ collection. Le bouton correspondant est
   * affiché dans la barre d'actions.
   */
  toggleWishlistAction: ToggleWishlistAction;
  /**
   * Jeux candidats pour la liaison d'extension : selon que le jeu courant
   * est lui-même une extension ou non, ces candidats sont soit des jeux
   * de base potentiels, soit des extensions potentielles. Filtré côté
   * serveur (cf. listGamesLinkableAsExtension / AsParent).
   */
  linkableGames: LinkableGame[];
  linkExtensionAction: LinkExtensionAction;
  unlinkExtensionAction: UnlinkExtensionAction;
  /**
   * Lien « Mode table » (grand affichage pendant la partie) — fourni par la
   * page hôte quand le jeu a une aide non vide. null = pas de bouton.
   */
  tableModeHref?: string | null;
};

export function GameDetailView({
  game,
  playStats,
  playHistory,
  backHref,
  backLabel,
  deleteAction,
  redirectAfterDelete,
  toggleWishlistAction,
  linkableGames,
  linkExtensionAction,
  unlinkExtensionAction,
  tableModeHref = null,
}: Props) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const note = game.personalNote;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      {/* Hero : image + identité + actions */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-[minmax(180px,260px)_1fr] sm:items-start">
        {/* Image (ou placeholder si absente).
            Pattern "image + blur background" pour ne rien rogner même
            si l'image source a un ratio différent du conteneur 4:3
            (cas typique des couvertures de boîte ~16:10). */}
        <div className="overflow-hidden rounded-xl border bg-muted shadow-sm">
          {game.imageUrl ? (
            <div className="relative aspect-[4/3] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.imageUrl}
                alt=""
                aria-hidden
                loading="lazy"
                className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-xl"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.imageUrl}
                alt={game.name}
                loading="lazy"
                className="relative size-full object-contain"
              />
            </div>
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 dark:from-amber-950 dark:to-amber-900 dark:text-amber-300">
              <Dices className="size-16 opacity-60" />
            </div>
          )}
        </div>

        {/* Identité + actions */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {game.name}
            </h1>
            {game.parentGame ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Puzzle className="size-3.5" />
                Extension de{" "}
                <Link
                  href={
                    game.parentGame.wishlist
                      ? `/wishlist/${game.parentGame.id}`
                      : `/library/${game.parentGame.id}`
                  }
                  className="font-medium text-foreground underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-400"
                >
                  {game.parentGame.name}
                </Link>
              </p>
            ) : null}
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground">
                {game.designer ? <>par {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}

            {/* Badges : statut, tags, source */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {game.wishlist ? (
                <Badge
                  variant="secondary"
                  className="gap-1 bg-violet-100 font-normal text-violet-800 dark:bg-violet-950 dark:text-violet-200"
                >
                  <Bookmark className="size-3" />
                  Wishlist
                </Badge>
              ) : null}
              {game.types.map((t) => (
                <TagBadge key={t.id} tag={t} size="sm" />
              ))}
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
              {game.source === "MANUAL" ? (
                <Badge variant="outline" className="font-normal">
                  Saisie manuelle
                </Badge>
              ) : null}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {tableModeHref ? (
              <Link
                href={tableModeHref}
                className={buttonVariants({ size: "default" })}
              >
                <BookOpen />
                Mode table
              </Link>
            ) : null}
            <ToggleWishlistButton
              gameId={game.id}
              isWishlist={game.wishlist}
              action={toggleWishlistAction}
            />
            <Link
              href={`/library/${game.id}/edit`}
              className={buttonVariants({
                variant: "outline",
                size: "default",
              })}
            >
              <Edit />
              Éditer
            </Link>
            <DeleteGameDialog
              gameId={game.id}
              gameName={game.name}
              action={deleteAction}
              redirectAfterDelete={redirectAfterDelete}
            />
          </div>

          {/* Indicateur "déjà joué N fois" — seulement si pertinent */}
          {playStats.totalPlayed > 0 ? (
            <div className="inline-flex w-fit items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground">
              <History className="size-3.5" />
              Joué {playStats.totalPlayed} fois en soirée
            </div>
          ) : null}
        </div>
      </section>

      {/* Stats cards : joueurs, durée, complexité, âge */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={Users}
          label="Joueurs"
          value={formatPlayers(game.minPlayers, game.maxPlayers)}
          accent="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
        />
        <StatCard
          icon={Clock}
          label="Durée"
          value={duration ?? "—"}
          accent="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
        />
        <StatCard
          icon={PenLine}
          label="Complexité"
          value={
            game.complexity != null ? (
              <span className="inline-flex items-center gap-1.5">
                <ComplexityDots value={game.complexity} />
                <span className="text-xs text-muted-foreground">
                  {game.complexity.toFixed(1)}
                </span>
              </span>
            ) : (
              "—"
            )
          }
          accent="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
        />
        <StatCard
          icon={Baby}
          label="Âge"
          value={game.minAge != null ? `${game.minAge}+` : "—"}
          accent="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        />
      </section>

      {/* Logistique : installation / explication / rangement — affichée
          seulement si au moins un champ est renseigné. */}
      {game.setupMinutes != null ||
      game.explainMinutes != null ||
      game.storageLocation ? (
        <section className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-card px-5 py-3 text-sm">
          {game.setupMinutes != null ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4 text-muted-foreground" />
              Installation ~{game.setupMinutes} min
            </span>
          ) : null}
          {game.explainMinutes != null ? (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-4 text-muted-foreground" />
              Explication ~{game.explainMinutes} min
            </span>
          ) : null}
          {game.storageLocation ? (
            <span className="inline-flex items-center gap-1.5">
              <Archive className="size-4 text-muted-foreground" />
              {game.storageLocation}
            </span>
          ) : null}
        </section>
      ) : null}

      {/* Contenu : description + notes personnelles côte à côte */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Description (2/3 sur desktop) */}
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            À propos
          </h2>
          <div className="rounded-xl border bg-card p-5 text-sm leading-relaxed">
            {game.description ? (
              <p className="text-foreground">{game.description}</p>
            ) : (
              <p className="italic text-muted-foreground">
                Aucune description pour ce jeu. Édite-le pour en ajouter une.
              </p>
            )}
            {/* Fallback : si on a min/max joueurs verbeux ou éditeur que
                les stats cards ne montrent pas en clair, on les affiche
                ici en complément (rarement utile mais cohérent). */}
            <p className="mt-3 text-xs text-muted-foreground">
              {formatPlayersLong(game.minPlayers, game.maxPlayers)}
              {game.publisher ? <> · Édité par {game.publisher}</> : null}
            </p>
          </div>
        </div>

        {/* Mes notes (1/3 sur desktop) */}
        <div className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Mes notes
          </h2>
          <div className="space-y-3 rounded-xl border bg-card p-5">
            {note?.rating ? (
              <div
                className="inline-flex items-center gap-1 text-amber-600"
                aria-label={`Note perso ${note.rating} sur 5`}
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={
                      "size-5 " +
                      (i < note.rating!
                        ? "fill-amber-500 text-amber-500"
                        : "text-muted-foreground/30")
                    }
                  />
                ))}
                <span className="ml-1 text-sm font-medium text-foreground">
                  {note.rating}/5
                </span>
              </div>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                Pas encore de note.
              </p>
            )}

            {note?.comment ? (
              <p className="border-t pt-3 text-sm leading-relaxed">
                {note.comment}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Règles — section pleine largeur, affichée seulement si remplie.
          Rendue en Markdown léger (gras, italique, listes, liens). */}
      {game.rules ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            <BookOpen className="size-4" />
            Règles
          </h2>
          <div className="rounded-xl border bg-card p-5">
            <MarkdownContent value={game.rules} />
          </div>
        </section>
      ) : null}

      {/* Extensions / Jeu de base — section pleine largeur. Le composant
          se charge de décider quoi afficher selon le statut du jeu. */}
      <ExtensionsSection
        gameId={game.id}
        parentGame={game.parentGame}
        extensions={game.extensions.map((e) => ({
          id: e.id,
          name: e.name,
          imageUrl: e.imageUrl,
          thumbnailUrl: e.thumbnailUrl,
          wishlist: e.wishlist,
        }))}
        linkableGames={linkableGames}
        linkAction={linkExtensionAction}
        unlinkAction={unlinkExtensionAction}
      />

      {/* Historique des parties — auto-caché si totalPlayed=0. */}
      <GamePlayHistory stats={playStats} history={playHistory} />
    </div>
  );
}
