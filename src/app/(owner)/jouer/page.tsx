import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ChevronRight, History, Sparkles } from "lucide-react";
import { PlayEntryActions, type DraftGame } from "@/components/play/live-draft-banner";
import { MobileActions } from "@/components/nav/mobile-actions";
import { listGames } from "@/server/games";
import { pageTitle } from "@/lib/page-title";
import { getNextNightSummary } from "@/server/home";
import { nightTicketParts } from "@/lib/format-date";
import { GameTable } from "@/components/library/game-table";
import { getRecommendationContext } from "@/server/recommendation-context";
import { getTypicalPlayersCount } from "@/server/plays";
import { isNightSoon } from "@/lib/night-window";

export const metadata = { title: pageTitle("Jouer") };

export default async function JouerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const [games, nextNight, context, typicalPlayers] = await Promise.all([listGames(), getNextNightSummary(), getRecommendationContext(), getTypicalPlayersCount()]);
  const available = games.filter(game => game.parentGameId == null && game.loans.length === 0);
  const soonNight = nextNight && !nextNight.datePending && isNightSoon(nextNight.date, new Date()) ? nextNight : null;
  const ticketDate = nextNight && nightTicketParts(nextNight);
  const drafts = Object.fromEntries(games.map(game => [game.id, {
    name: game.name, imageUrl: game.imageUrl, thumbnailUrl: game.thumbnailUrl,
  }])) satisfies Record<string, DraftGame>;

  return (
    <div className="space-y-6 py-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">Jouer</p>
          <h1 className="text-title">À la table</h1>
          <p className="mt-1 max-w-[70ch] text-muted-foreground">Préparer une partie, reprendre le jeu ou enregistrer un résultat.</p>
        </div>
        <div className="shrink-0 md:hidden"><MobileActions /></div>
      </header>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
        <div className="min-w-0 space-y-5">
          <PlayEntryActions games={drafts} />

          <Link href="/tonight" className="flex min-h-20 min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 hover:bg-accent/50">
            <span className="min-w-0 flex-1">
              <strong className="block font-heading text-lg">Ce soir, on joue quoi ?</strong>
              <span className="block text-sm text-muted-foreground">Une idée de jeu selon le groupe, le temps et l’envie.</span>
            </span>
            <span className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-field bg-card px-3 text-sm font-semibold">
              <Sparkles className="size-4" aria-hidden /> Trouver un jeu
            </span>
          </Link>
        </div>

        <section aria-labelledby="next-night-title" className="min-w-0 space-y-3">
          <h2 id="next-night-title" className="font-heading text-xl font-bold">Prochaine soirée</h2>
          {nextNight && ticketDate ? (
            <Link href={`/nights/${nextNight.id}`}
              className="group grid min-w-0 grid-cols-[4.25rem_minmax(0,1fr)] overflow-hidden rounded-xl border bg-ticket hover:border-field sm:grid-cols-[5.5rem_minmax(0,1fr)]">
              <span className="flex flex-col items-center justify-center gap-1 border-r border-dashed border-field px-2 py-4 text-center">
                <span className="text-[11px] font-bold uppercase">{ticketDate.weekday}</span>
                <span className="font-display text-4xl leading-none font-bold tabular-nums">{ticketDate.day}</span>
                <span className="text-xs font-semibold">{ticketDate.month}</span>
                {ticketDate.time && <span className="text-xs tabular-nums">{ticketDate.time}</span>}
              </span>
              <span className="min-w-0 space-y-2 p-3 sm:p-4">
                <span className="block text-xs font-bold tracking-wider text-muted-foreground uppercase">À venir</span>
                <strong className="block font-heading text-lg leading-tight wrap-anywhere">{nextNight.title}</strong>
                <span className="block text-sm text-muted-foreground">
                  {nextNight.yesCount} confirmé{nextNight.yesCount > 1 ? "s" : ""}
                  {nextNight.maybeCount > 0 && ` · ${nextNight.maybeCount} peut-être`}
                  {" · "}{nextNight.gameCount} jeu{nextNight.gameCount > 1 ? "x" : ""} proposé{nextNight.gameCount > 1 ? "s" : ""}
                </span>
                {nextNight.announced && <span className="block text-sm wrap-anywhere"><strong>{nextNight.announced.name}</strong> · au programme</span>}
                <span className="mt-1 inline-flex min-h-11 items-center gap-1 rounded-lg border border-field bg-card px-3 text-sm font-semibold">
                  Ouvrir la soirée <ChevronRight className="size-4 shrink-0" aria-hidden />
                </span>
              </span>
            </Link>
          ) : (
            <div className="space-y-3 rounded-xl border bg-card p-4">
              <p className="font-semibold">Pas de soirée prévue</p>
              <Link href="/nights/new" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:opacity-90">
                <CalendarPlus className="size-5 shrink-0" aria-hidden /> Organiser une soirée
              </Link>
            </div>
          )}

          <Link href="/nights" className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border bg-card p-3 hover:bg-accent/50">
            <CalendarDays className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 flex-1"><strong className="block">Mes soirées</strong><span className="text-sm text-muted-foreground">À venir et passées</span></span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
          <Link href="/history" className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border bg-card p-3 hover:bg-accent/50">
            <History className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 flex-1"><strong className="block">Journal des parties</strong><span className="text-sm text-muted-foreground">Retrouver un résultat</span></span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
          {nextNight && <Link href="/nights/new" className="inline-flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            <CalendarPlus className="size-4 shrink-0" aria-hidden /> Organiser une soirée
          </Link>}
        </section>
      </div>

      {available.length > 0 && <section id="table" className="min-w-0 space-y-3 scroll-mt-4">
        <div>
          <h2 className="font-heading text-xl font-bold">Préparer la table</h2>
          <p className="mt-1 text-sm text-muted-foreground">Affiner les suggestions, sans modifier les votes de la soirée.</p>
        </div>
        <GameTable key={soonNight?.id ?? "libre"} typicalPlayers={typicalPlayers} night={soonNight}
          games={available.map(game => ({
            id: game.id, name: game.name, imageUrl: game.imageUrl ?? game.thumbnailUrl,
            minPlayers: game.minPlayers, maxPlayers: game.maxPlayers, durationMin: game.durationMin,
            durationMax: game.durationMax, setupMinutes: game.setupMinutes, explainMinutes: game.explainMinutes,
            recent: context.recentlyPlayedGameIds.has(game.id), unplayed: !context.playedAtLeastOnceIds.has(game.id),
            rating: game.personalNote?.rating ?? null,
          }))} />
        <Link href="/?accueil=classique" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">Suggestion classique dans la ludothèque</Link>
      </section>}
    </div>
  );
}
