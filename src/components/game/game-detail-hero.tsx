// Hero de la fiche jeu : image floutée en fond, couverture nette, titre,
// pitch, ligne mémoire, filiation, badges de rebond.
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
  Bookmark,
  Clock,
  ExternalLink,
  Puzzle,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TagBadge } from "@/components/game/tag-badge";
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
  showLibraryLinks = true,
}: Props) {
  return (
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

      {actionsSlot}

      <div className="relative flex flex-col items-center gap-5 p-5 pt-12 sm:flex-row sm:items-end sm:gap-8 sm:p-8 sm:pt-14">
        {/* Couverture nette, zoom léger au hover. */}
        <div className="group w-44 shrink-0 overflow-hidden rounded-xl bg-card shadow-lg sm:w-56">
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

          {game.parentGame ? (
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Puzzle className="size-3.5" />
              Extension de{" "}
              {showLibraryLinks ? (
                <Link
                  href={
                    game.parentGame.wishlist
                      ? `/wishlist/${game.parentGame.id}`
                      : `/library/${game.parentGame.id}`
                  }
                  className="font-medium text-foreground underline underline-offset-2 hover:text-mustard-700 dark:hover:text-mustard-400"
                >
                  {game.parentGame.name}
                </Link>
              ) : (
                <span className="font-medium text-foreground">
                  {game.parentGame.name}
                </span>
              )}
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
            {showLibraryLinks && game.wishlist ? (
              <Badge
                variant="secondary"
                className="gap-1 bg-violet-100 font-normal text-violet-800 dark:bg-violet-950 dark:text-violet-200"
              >
                <Bookmark className="size-3" />
                Wishlist
              </Badge>
            ) : null}
            {game.types.map((t) =>
              showLibraryLinks ? (
                <Link
                  key={t.id}
                  href={`/library?tags=${t.id}`}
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
                  href={`/library?players=${game.maxPlayers}`}
                  title={`Voir les jeux jouables à ${game.maxPlayers}`}
                  className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Users className="size-3" />
                  Jouable à {game.maxPlayers}
                </Link>
                {game.durationMax != null || game.durationMin != null
                  ? (() => {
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
