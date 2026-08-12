// Vue détaillée d'un jeu — partagée entre /library/[id] et /wishlist/[id].
//
// Refonte « fiche vivante » (lot 1 audit UX) :
//   - Hero immersif : image floutée en fond + couverture nette, titre,
//     pitch de l'aide en exergue, mémoire des parties en une ligne
//   - Actions d'admin (wishlist / éditer / supprimer) repliées dans un
//     menu « ⋯ » — un seul geste visible : jouer
//   - Carte « Prêt à jouer ? » (mode table + temps d'explication) ou CTA
//     de création d'aide
//   - Bandeau de stats unifié (joueurs, durée, complexité en mots, âge,
//     logistique) — sobre, la hiérarchie vient de la typo
//   - Entrées en scène animate-fade-up en cascade (CSS pur, respecte
//     prefers-reduced-motion)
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
  Coins,
  Edit,
  ExternalLink,
  LibraryBig,
  MoreHorizontal,
  PenLine,
  Puzzle,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ExpandableText } from "@/components/shared/expandable-text";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { GamePlaceholder } from "@/components/game/game-placeholder";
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
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";
import { formatRelativeTime } from "@/lib/format-date";
import {
  computeCostPerPlay,
  formatDuration,
  formatPlayersLong,
} from "@/lib/format-game";
import type {
  DeletePlayAction,
  LogPlayAction,
} from "@/components/game/game-play-controls";
import type {
  GamePlaySession,
  GamePlayStats,
  GameWithNote,
} from "@/server/games";
import type { PlayEntry } from "@/server/plays";

type Props = {
  game: GameWithNote;
  /**
   * Stats agrégées sur les parties (total, moyenne note, dernière partie).
   * `playStats.totalPlayed` sert aussi pour la ligne mémoire du hero.
   */
  playStats: GamePlayStats;
  /** Historique chronologique inverse des parties de soirée (≤10 entrées) —
   *  sert à enrichir le journal (gagnant, note, scores). */
  playHistory: GamePlaySession[];
  /** Journal complet des parties (soirée + hors soirée), source Play. */
  plays: PlayEntry[];
  /** Enregistre une partie hors soirée depuis la fiche. */
  logPlayAction: LogPlayAction;
  /** Supprime une partie hors soirée du journal. */
  deletePlayAction: DeletePlayAction;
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
   * dans le menu « ⋯ ».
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
  /** Lien vers l'éditeur d'aide — affiche le CTA « Crée l'aide » si pas
   *  d'aide. Absent (wishlist) = pas de carte aide du tout. */
  editAidHref?: string | null;
  /** Pitch de l'aide de jeu — affiché en exergue sous le titre. */
  pitch?: string | null;
};

/** Complexité en mots — mêmes bandes que le sélecteur « Ce soir ? ». */
function complexityLabel(c: number): string {
  if (c <= 2) return "Léger";
  if (c <= 3) return "Familial +";
  return "Expert";
}

export function GameDetailView({
  game,
  playStats,
  playHistory,
  plays,
  logPlayAction,
  deletePlayAction,
  backHref,
  backLabel,
  deleteAction,
  redirectAfterDelete,
  toggleWishlistAction,
  linkableGames,
  linkExtensionAction,
  unlinkExtensionAction,
  tableModeHref = null,
  editAidHref = null,
  pitch = null,
}: Props) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const note = game.personalNote;
  const lastWinner = playHistory[0]?.winner?.name ?? null;
  const lastPlayedAgo = formatRelativeTime(playStats.lastPlayedAt);
  // Coût par partie : prix perso / parties du journal (Play, donc soirée
  // ET hors soirée — c'est ce qui le rend juste depuis S1).
  const costPerPlay = computeCostPerPlay(
    note?.priceCents ?? null,
    playStats.totalPlayed,
  );

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      {/* ================= HERO immersif ================= */}
      <section className="animate-fade-up relative -mx-4 overflow-hidden border-y bg-muted sm:mx-0 sm:rounded-2xl sm:border">
        {/* Fond : la même image floutée + dégradé vers le fond de page —
            immersif sans nuire à la lisibilité du texte. */}
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            aria-hidden
            loading="lazy"
            className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-2xl"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />

        {/* Menu « ⋯ » : wishlist / éditer / supprimer. <details> natif —
            ponytail: ne se referme pas au clic extérieur (plafond accepté,
            un vrai dropdown demanderait un composant client dédié). */}
        <details className="absolute right-3 top-3 z-20 sm:right-5 sm:top-5">
          <summary
            aria-label="Plus d'actions"
            className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full border bg-background/80 backdrop-blur transition hover:bg-background [&::-webkit-details-marker]:hidden"
          >
            <MoreHorizontal className="size-4" />
          </summary>
          <div className="animate-fade-up absolute right-0 mt-2 flex w-56 flex-col items-stretch gap-1.5 rounded-xl border bg-card p-2 shadow-lg">
            <ToggleWishlistButton
              gameId={game.id}
              isWishlist={game.wishlist}
              action={toggleWishlistAction}
            />
            <Link
              href={`/library/${game.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              <Edit />
              Éditer
            </Link>
            {!game.wishlist ? (
              <Link
                href={`/shelf?jeu=${game.id}`}
                className={buttonVariants({ variant: "outline", size: "default" })}
              >
                <LibraryBig />
                Voir en étagère
              </Link>
            ) : null}
            <DeleteGameDialog
              gameId={game.id}
              gameName={game.name}
              action={deleteAction}
              redirectAfterDelete={redirectAfterDelete}
            />
          </div>
        </details>

        <div className="relative flex flex-col items-center gap-5 p-5 pt-12 sm:flex-row sm:items-end sm:gap-8 sm:p-8 sm:pt-14">
          {/* Couverture nette, zoom léger au hover. */}
          <div className="group w-44 shrink-0 overflow-hidden rounded-xl border bg-card shadow-lg sm:w-56">
            {game.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={game.imageUrl}
                alt={game.name}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <GamePlaceholder name={game.name} className="aspect-[4/3] w-full" />
            )}
          </div>

          {/* Identité */}
          <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {game.name}
            </h1>

            {/* Pitch de l'aide en exergue — la phrase qui donne envie. */}
            {pitch ? (
              <p className="font-heading text-lg italic leading-snug text-foreground/80">
                « {pitch} »
              </p>
            ) : null}

            {/* Mémoire : joué N fois · dernière il y a X — vainqueur Y. */}
            {playStats.totalPlayed > 0 ? (
              <a
                href="#historique"
                className="inline-flex flex-wrap items-center justify-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:justify-start"
              >
                <Trophy className="size-4 text-amber-600" />
                Joué {playStats.totalPlayed} fois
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
              </a>
            ) : null}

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

            {/* Badges : statut, tags (cliquables → bibliothèque filtrée),
                chips de rebond (joueurs / durée), source. La fiche devient
                un point de départ, pas un cul-de-sac. */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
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
                <Link
                  key={t.id}
                  href={`/library?tags=${t.id}`}
                  title={`Voir les jeux « ${t.name} »`}
                  className="rounded-full transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <TagBadge tag={t} size="sm" />
                </Link>
              ))}
              <Link
                href={`/library?players=${game.maxPlayers}`}
                title={`Voir les jeux jouables à ${game.maxPlayers}`}
                className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Users className="size-3" />
                Jouable à {game.maxPlayers}
              </Link>
              {game.durationMax != null || game.durationMin != null ? (
                (() => {
                  const d = game.durationMax ?? game.durationMin!;
                  const bucket =
                    [15, 30, 45, 60, 90, 120].find((b) => b >= d) ?? 120;
                  return (
                    <Link
                      href={`/library?maxDuration=${bucket}`}
                      title={`Voir les jeux en ${bucket} min ou moins`}
                      className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <Clock className="size-3" />≤ {bucket} min
                    </Link>
                  );
                })()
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
              {game.source === "MANUAL" ? (
                <Badge variant="outline" className="font-normal">
                  Saisie manuelle
                </Badge>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* ================= Prêt à jouer ? ================= */}
      {tableModeHref ? (
        <section className="animate-fade-up flex flex-wrap items-center gap-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-amber-100/50 p-5 [animation-delay:60ms] dark:border-amber-900 dark:from-amber-950 dark:to-amber-950/40">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <BookOpen className="size-5" />
          </span>
          <div className="min-w-40 flex-1">
            <p className="font-semibold">Prêt à jouer ?</p>
            <p className="text-sm text-muted-foreground">
              {game.explainMinutes != null
                ? `Règles expliquées en ~${game.explainMinutes} min. `
                : null}
              L&apos;aide de jeu complète est plus bas sur cette page.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={tableModeHref} className={buttonVariants({ size: "default" })}>
              <BookOpen />
              Mode table
            </Link>
            <a
              href="#aide"
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              Voir l&apos;aide
            </a>
          </div>
        </section>
      ) : editAidHref ? (
        <Link
          href={editAidHref}
          className="animate-fade-up group flex items-center gap-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-5 transition [animation-delay:60ms] hover:border-amber-500 hover:bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 dark:hover:bg-amber-950/60"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-600/90 text-white shadow-sm transition group-hover:scale-105">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Crée l&apos;aide de jeu</span>
            <span className="block text-sm text-muted-foreground">
              Pitch, tour de jeu, actions, scoring — prêt à dégainer à la table.
            </span>
          </span>
        </Link>
      ) : null}

      {/* ================= Bandeau stats unifié ================= */}
      <section className="animate-fade-up flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card px-5 py-4 [animation-delay:120ms]">
        <StatItem
          icon={<Users className="size-4 text-amber-600" />}
          label="Joueurs"
          value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
        />
        <StatItem
          icon={<Clock className="size-4 text-amber-600" />}
          label="Durée"
          value={duration ?? "—"}
        />
        <StatItem
          icon={<PenLine className="size-4 text-amber-600" />}
          label="Complexité"
          value={
            game.complexity != null ? (
              <span className="inline-flex items-center gap-1.5">
                {complexityLabel(game.complexity)}
                <ComplexityDots value={game.complexity} />
              </span>
            ) : (
              "—"
            )
          }
        />
        <StatItem
          icon={<Baby className="size-4 text-amber-600" />}
          label="Âge"
          value={game.minAge != null ? `${game.minAge}+` : "—"}
        />
        {game.setupMinutes != null ? (
          <StatItem
            icon={<Clock className="size-4 text-amber-600" />}
            label="Installation"
            value={`~${game.setupMinutes} min`}
          />
        ) : null}
        {game.explainMinutes != null ? (
          <StatItem
            icon={<BookOpen className="size-4 text-amber-600" />}
            label="Explication"
            value={`~${game.explainMinutes} min`}
          />
        ) : null}
        {game.storageLocation ? (
          <StatItem
            icon={<Archive className="size-4 text-amber-600" />}
            label="Rangement"
            value={game.storageLocation}
          />
        ) : null}
        {/* Coût par partie — seulement si un prix d'achat est saisi. Un jeu
            jamais joué affiche son prix plutôt qu'une division par zéro. */}
        {costPerPlay.kind === "value" ? (
          <StatItem
            icon={<Coins className="size-4 text-amber-600" />}
            label="Coût par partie"
            value={
              <span className="inline-flex items-baseline gap-1.5">
                {costPerPlay.perPlay}
                <span className="text-xs font-normal text-muted-foreground">
                  ({costPerPlay.price} / {costPerPlay.playCount} partie
                  {costPerPlay.playCount > 1 ? "s" : ""})
                </span>
              </span>
            }
          />
        ) : costPerPlay.kind === "never-played" ? (
          <StatItem
            icon={<Coins className="size-4 text-amber-600" />}
            label="Coût par partie"
            value={
              <span className="inline-flex items-baseline gap-1.5">
                {costPerPlay.price}
                <span className="text-xs font-normal text-muted-foreground">
                  (jamais joué — à sortir !)
                </span>
              </span>
            }
          />
        ) : null}
      </section>

      {/* Contenu : description + notes personnelles côte à côte */}
      <section className="animate-fade-up grid grid-cols-1 gap-4 [animation-delay:180ms] lg:grid-cols-3">
        {/* Description (2/3 sur desktop) */}
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            À propos
          </h2>
          <div className="rounded-xl border bg-card p-5 text-sm leading-relaxed">
            {game.description ? (
              <ExpandableText
                text={game.description}
                className="text-foreground"
              />
            ) : (
              <p className="italic text-muted-foreground">
                Aucune description pour ce jeu. Édite-le pour en ajouter une.
              </p>
            )}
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
        <section className="animate-fade-up space-y-3 [animation-delay:240ms]">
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
      <div className="animate-fade-up [animation-delay:300ms]">
        <ExtensionsSection
          gameId={game.id}
          parentGame={game.parentGame}
          isOwned={!game.wishlist}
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
      </div>

      {/* Historique des parties — auto-caché si totalPlayed=0. Cible de
          l'ancre « mémoire » du hero. */}
      <div id="historique" className="animate-fade-up scroll-mt-20 [animation-delay:360ms]">
        <GamePlayHistory
          gameId={game.id}
          stats={playStats}
          history={playHistory}
          plays={plays}
          canLog={!game.wishlist}
          logPlayAction={logPlayAction}
          deletePlayAction={deletePlayAction}
        />
      </div>
    </div>
  );
}

/** Une stat du bandeau : icône ambre + label discret + valeur nette. */
function StatItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      {icon}
      <div className="leading-tight">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
