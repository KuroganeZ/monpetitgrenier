// Une identité commune aux trois onglets. Les actions de gestion et les
// liens vers le reste de la collection restent réservés au propriétaire.
import Link from "next/link";
import {
  Clock,
  ChevronDown,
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
import { isFavorite } from "@/lib/rating";
import { formatLoanAge, loanAge } from "@/lib/loans";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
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
   * durée) et les infos de gestion (prêt, coup de cœur). Faux côté
   * invité : ces liens mènent à des pages protégées.
   */
  showLibraryLinks?: boolean;
};

export function GameDetailHero({
  game,
  totalPlayed,
  lastPlayedAgo,
  lastWinner,
  historyHref,
  actionsSlot,
  primaryActions,
  showLibraryLinks = true,
}: Props) {
  // Jamais sorti : ni partie au journal, ni « déjà joué avant ».
  const neverPlayed = totalPlayed === 0 && !game.playedBefore;
  // Prêt en cours : affaire du propriétaire, pas des invités.
  const loan = showLibraryLinks ? game.loans[0] : undefined;
  const coverSrc = game.imageUrl ?? game.thumbnailUrl;
  // Via l'optimiseur : l'original BGG pèse souvent 1 à 3 Mo.
  const coverSizes = "(min-width: 640px) 192px, 112px";
  // Coup de cœur (10/10) : ma note, donc jamais côté invité.
  const favorite = showLibraryLinks && isFavorite(game.personalNote?.rating);

  return (
    // Arrivée sur la fiche : la boîte se pose (animate-cover-in), puis
    // l'identité monte juste après. Le reste de la fiche suit en cascade
    // (cf. GameDetailView).
    <section data-game-detail-hero className="relative min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-7">
      {actionsSlot}
      <div className="flex items-start gap-3 sm:items-center sm:gap-6">
        {/* La boîte entière, sans rogner l'image, dans le cadre papier. */}
        <CoverArrival gameId={game.id} className="relative w-24 shrink-0 min-[360px]:w-28 sm:w-48">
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
            <span className="absolute top-2 -left-1 -rotate-[4deg] bg-mustard-300 px-1.5 py-0.5 font-heading text-[10px] font-extrabold tracking-wide text-paper-foreground shadow-sm sm:top-4 sm:px-2.5 sm:text-sm">
              Coup de cœur
            </span>
          ) : null}
        </CoverArrival>
        {/* Identité */}
        <div className="animate-arrive min-w-0 flex-1 space-y-2 [animation-delay:180ms]">
          <div className={actionsSlot ? "space-y-1 sm:pr-14" : "space-y-1"}>
            <h1 className={`font-heading text-[22px] leading-tight font-extrabold [overflow-wrap:anywhere] min-[360px]:text-2xl sm:text-4xl lg:text-5xl ${actionsSlot ? "min-h-11 before:float-right before:h-11 before:w-12 before:content-[''] sm:min-h-0 sm:before:hidden" : ""}`}>{game.name}</h1>
            {game.description && <p className="line-clamp-3 text-sm leading-relaxed">{game.description}</p>}
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {game.designer ? <>de {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}
          </div>
          {/* Statuts : une étiquette par fait, icône + libellé. */}
          {loan ||
          neverPlayed ||
          game.parentGame ||
          game.extensions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal [&_[data-slot=badge]]:[overflow-wrap:anywhere]">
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
                    href={`/library/${game.parentGame.id}`}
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
        </div>
      </div>
      <div className="mt-4 flex min-w-0 flex-wrap items-start gap-2 sm:mt-2 sm:gap-x-3 sm:gap-y-1">
        {primaryActions}
        {/* Types et liens vers la ludothèque filtrée. */}
        <details className="group w-full min-w-0 border-t pt-1 sm:w-auto sm:min-w-44 sm:flex-1 sm:border-0 sm:pt-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span>Types et jeux similaires</span>
            <ChevronDown className="ml-auto size-4 shrink-0 transition sm:ml-0 group-open:rotate-180" aria-hidden />
          </summary>
          <div className="flex flex-wrap items-center gap-2 pb-2">
            {game.types.map((t) =>
              showLibraryLinks ? (
                <Link
                  key={t.id}
                  href={`/?tags=${t.id}`}
                  title={`Voir les jeux « ${t.name} »`}
                  className="min-w-0 max-w-full rounded-full transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <TagBadge tag={t} size="sm" className="max-w-full" />
                </Link>
              ) : (
                <TagBadge key={t.id} tag={t} size="sm" className="max-w-full" />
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
        </details>
      </div>
    </section>
  );
}
