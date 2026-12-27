import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ClipboardCheck, Dices, Play, Sparkles, Timer } from "lucide-react";
import { LiveDraftBanner, type DraftGame } from "@/components/play/live-draft-banner";
import { MobileActions } from "@/components/nav/mobile-actions";
import { listGames } from "@/server/games";
import { pageTitle } from "@/lib/page-title";
import { getNextNightSummary } from "@/server/home";
import { formatTicketDate } from "@/lib/format-date";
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
  const ticketDate = nextNight && formatTicketDate(nextNight.date);
  const drafts = Object.fromEntries(games.map(game => [game.id, {
    name: game.name, imageUrl: game.imageUrl, thumbnailUrl: game.thumbnailUrl,
  }])) satisfies Record<string, DraftGame>;

  return (
    <div className="space-y-6 py-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-title">Jouer</h1>
          <p className="mt-1 max-w-[70ch] text-muted-foreground">Lancer, reprendre, enregistrer une partie ou se retrouver.</p>
        </div>
        <div className="md:hidden"><MobileActions /></div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/parties/nouvelle?mode=direct" className="flex min-h-20 items-center gap-3 rounded-xl bg-primary p-4 text-primary-foreground">
          <Play className="size-6 shrink-0" aria-hidden />
          <span><strong className="block text-lg">Lancer une partie</strong><span>Chrono et tours de jeu</span></span>
        </Link>
        <Link href="/parties/nouvelle?mode=fini" className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
          <ClipboardCheck className="size-6 shrink-0 text-primary" aria-hidden />
          <span><strong className="block text-lg">Saisir un résultat</strong><span className="text-muted-foreground">Partie déjà terminée</span></span>
        </Link>
      </div>

      <Link href="/tonight" className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
        <Sparkles className="size-6 shrink-0 text-primary" aria-hidden />
        <span><strong className="block text-lg">Ce soir, on joue quoi ?</strong><span className="text-muted-foreground">Choisis pour moi selon le nombre de joueurs, le temps et l&apos;envie.</span></span>
      </Link>

      {available.length > 0 && <section id="table" className="space-y-2 scroll-mt-4">
        <h2 className="font-heading text-2xl">La table</h2>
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

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Reprendre</h2>
        <LiveDraftBanner games={drafts} />
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Timer aria-hidden className="size-4 shrink-0" />Les parties en cours sur cet appareil apparaissent ici.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">Soirées</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/nights" className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
            <CalendarDays className="size-6 shrink-0 text-primary" aria-hidden />
            <span><strong className="block text-lg">Mes soirées</strong><span className="text-muted-foreground">Voir les prochaines dates et les soirées passées</span></span>
          </Link>
          <Link href="/nights/new" className="flex min-h-20 items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
            <CalendarPlus className="size-6 shrink-0 text-primary" aria-hidden />
            <span><strong className="block text-lg">Organiser une soirée</strong><span className="text-muted-foreground">Choisir une date et inviter</span></span>
          </Link>
        </div>
        {nextNight && ticketDate && <Link href={`/nights/${nextNight.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 hover:bg-muted">
          <span className="min-w-0"><span className="block text-xs font-semibold text-muted-foreground">Prochaine soirée</span><strong className="block wrap-anywhere">{nextNight.title}</strong></span>
          <span className="shrink-0 text-sm text-muted-foreground">{nextNight.datePending ? "Date à choisir" : `${ticketDate.day} · ${ticketDate.time}`}</span>
        </Link>}
      </section>
      <Link href="/parties/nouvelle?hors=1" className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-4 font-semibold hover:bg-muted">
        <Dices className="size-5" aria-hidden />Partie hors collection
      </Link>
    </div>
  );
}
