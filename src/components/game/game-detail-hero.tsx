// Carte d'identité Rayons commune aux trois onglets du propriétaire.
// Les actions de gestion et les rebonds collection sont séparés du ticket.
import Link from "next/link";
import type { ReactNode } from "react";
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
import { GameIdentityFacts } from "@/components/game/game-stats-band";
import styles from "./game-detail.module.css";
import { isFavorite } from "@/lib/rating";
import { formatLoanAge, loanAge } from "@/lib/loans";
import type { GameWithNote, GuestGame } from "@/server/games";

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
};

export function GameDetailHero({
  game,
  totalPlayed,
  lastPlayedAgo,
  lastWinner,
  historyHref,
}: Props) {
  // Jamais sorti : ni partie au journal, ni « déjà joué avant ».
  const neverPlayed = totalPlayed === 0 && !game.playedBefore;
  // Prêt en cours : affaire du propriétaire, pas des invités.
  const loan = game.loans[0];
  const favorite = isFavorite(game.personalNote?.rating);

  return (
    <GameIdentityFrame
      game={game}
      collectionLabel={game.partedAt ? "Hors collection" : game.parentGame ? "Extension" : "Dans ma ludothèque"}
      coverBadge={<PlayedStamp gameId={game.id} gameName={game.name} totalPlayed={totalPlayed} />}
      coverOverlay={favorite ? (
        <span className="absolute top-2 -left-1 -rotate-[4deg] bg-mustard-300 px-1.5 py-0.5 font-heading text-[10px] font-extrabold tracking-wide text-paper-foreground shadow-sm sm:top-4 sm:px-2.5 sm:text-sm">
          Coup de cœur
        </span>
      ) : null}
    >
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
                <Link
                  href={`/library/${game.parentGame.id}`}
                  className="min-w-0 max-w-full rounded-sm transition hover:opacity-80"
                >
                  <Badge variant="extension">
                    <Puzzle aria-hidden />
                    Extension de {game.parentGame.name}
                  </Badge>
                </Link>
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
    </GameIdentityFrame>
  );
}

// Public presentation only. Private owner memory/status overlays are passed
// as already-rendered slots by the owner wrapper, never as guest data.
type IdentityGame = Pick<GuestGame,
  "id" | "name" | "imageUrl" | "thumbnailUrl" | "designer" | "publisher" |
  "parentGame" | "description" | "minPlayers" | "maxPlayers" | "bestPlayers" |
  "durationMin" | "durationMax" | "complexity" | "minAge" | "bggRating" |
  "setupMinutes" | "explainMinutes"
>;

function GameIdentityFrame({ game, collectionLabel, coverBadge, coverOverlay, children, guest = false }: {
  game: IdentityGame;
  collectionLabel: string;
  coverBadge?: ReactNode;
  coverOverlay?: ReactNode;
  guest?: boolean;
  children?: ReactNode;
}) {
  const coverSrc = game.imageUrl ?? game.thumbnailUrl;
  const coverSizes = "(min-width: 1024px) 400px, (min-width: 640px) 160px, 104px";
  const coverClass = `${styles.cover} relative min-w-0`;
  const cover = <>
        <div className="rounded-lg border border-paper-edge bg-paper p-1.5">
          <div className={`${styles.coverImage} relative overflow-hidden rounded-md bg-paper-tint`}>
            {coverBadge}
            <CoverFlight gameId={game.id}>
              <div className="absolute inset-0">
                {coverSrc ? <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes={coverSizes} fit="contain" /> : <GamePlaceholder name={game.name} className="size-full" />}
              </div>
            </CoverFlight>
          </div>
        </div>
        {coverOverlay}
  </>;
  return (
    <section data-detail-identity aria-label="Identité du jeu" className={`${styles.identity} rounded-xl border bg-card p-3 sm:p-4${game.name.length > 32 || game.parentGame ? " " + styles.longTitle : ""}`}>
      {guest ? <div className={coverClass}>{cover}</div> : <CoverArrival gameId={game.id} className={coverClass}>{cover}</CoverArrival>}

      <div className={`${styles.heading} min-w-0 space-y-1`}>
        <p className="text-xs font-semibold tracking-wide text-teal uppercase">{collectionLabel}</p>
        <h1 className={`text-title ${styles.title}`}>{game.name}</h1>
        {game.publisher || game.designer ? (
          <p className="hidden text-sm text-muted-foreground [overflow-wrap:anywhere] sm:block">
            {game.designer ? <>de {game.designer}</> : null}
            {game.designer && game.publisher ? " · " : null}
            {game.publisher ? <>{game.publisher}</> : null}
          </p>
        ) : null}
      </div>
      <div className={`${styles.facts} ${styles.themedFacts} min-w-0`}><GameIdentityFacts game={game} compact /></div>
      <div className={`${styles.meta} min-w-0 space-y-2`}>
        {game.description && <p className="line-clamp-1 text-sm leading-relaxed text-muted-foreground min-[360px]:line-clamp-2 sm:line-clamp-3">{game.description}</p>}
        {children}
      </div>
    </section>
  );
}

/** Strict guest DTO, same identity frame without owner status/memory. */
export function WorkspaceGameIdentity({ game }: { game: GuestGame }) {
  return (
    <GameIdentityFrame guest game={game} collectionLabel={game.parentGame ? "Extension" : "Dans la ludothèque"}>
      {game.parentGame || game.extensions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal [&_[data-slot=badge]]:[overflow-wrap:anywhere]">
          {game.parentGame && <Badge variant="extension"><Puzzle aria-hidden />Extension de {game.parentGame.name}</Badge>}
          {game.extensions.length > 0 && <Badge variant="extension"><Puzzle aria-hidden />{game.extensions.length} extension{game.extensions.length > 1 ? "s" : ""}</Badge>}
        </div>
      ) : null}
    </GameIdentityFrame>
  );
}

export function GameSimilarLinks({ game, guestBase }: { game: Pick<GuestGame,"types"|"maxPlayers"|"durationMax"|"durationMin"> & {source?: GameWithNote["source"]}; guestBase?: string }) {
  const base = guestBase ?? "/";
  return (
        <details className="group w-full min-w-0 border-t pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span>Types et jeux similaires</span>
            <ChevronDown className="ml-auto size-4 shrink-0 transition sm:ml-0 group-open:rotate-180" aria-hidden />
          </summary>
          <div className="flex flex-wrap items-center gap-2 pb-2">
            {game.types.map((t) =>
                <Link
                  key={t.id}
                  href={`${base}?tags=${encodeURIComponent(t.id)}`} prefetch={guestBase ? false : undefined}
                  title={`Voir les jeux « ${t.name} »`}
                  className="min-w-0 max-w-full rounded-full transition hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <TagBadge tag={t} size="sm" className="max-w-full" />
                </Link>,
            )}
            <>
                <Link
                  href={`${base}?players=${game.maxPlayers}`} prefetch={guestBase ? false : undefined}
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
                          href={`${base}?maxDuration=${bucket}`} prefetch={guestBase ? false : undefined}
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
            {/* La fiche BGG est dans la fiche étiquetée, ligne « BoardGameGeek ». */}
            {game.source === "MANUAL" ? (
              <Badge variant="outline" className="font-normal">
                Saisie manuelle
              </Badge>
            ) : null}
          </div>
        </details>
  );
}
