import Link from "next/link";
import { Plus, CalendarDays } from "lucide-react";
import { deletePlayAction } from "../library/[id]/actions";
import { filterJournal, journalPage, journalScope, journalStats } from "@/lib/play-journal";
import { journalTimeline } from "@/server/history";
import { pageTitle } from "@/lib/page-title";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { JournalHeading, JournalMetrics, JournalNav } from "@/components/journal/journal-chrome";
import { JournalFilters } from "@/components/journal/journal-filters";
import { JournalTimeline } from "@/components/journal/journal-timeline";

export const metadata = { title: pageTitle("Journal") };
type Props = { searchParams: Promise<{ filtre?: string; jeu?: string; partie?: string; page?: string; q?: string }> };

export default async function HistoryPage({ searchParams }: Props) {
  const sp = await searchParams;
  const scope = journalScope(sp.filtre);
  const gameId = typeof sp.jeu === "string" ? sp.jeu : "";
  const query = typeof sp.q === "string" ? sp.q : "";
  const all = await journalTimeline();
  const plays = filterJournal(all, scope, gameId, query);
  const stats = journalStats(plays);
  const counts = new Map<string, { name: string; count: number }>();
  for (const p of plays) {
    const row = counts.get(p.gameId) ?? { name: p.gameName, count: 0 };
    row.count++;
    counts.set(p.gameId, row);
  }
  const top = [...counts].sort((a, b) => b[1].count - a[1].count).slice(0, 10);
  const target = journalPage(plays, typeof sp.partie === "string" ? sp.partie : undefined, sp.page);
  const url = (n: number) => "/history?" + new URLSearchParams({
    ...(gameId ? { jeu: gameId } : scope ? { filtre: scope } : {}),
    ...(query ? { q: query } : {}), page: String(n),
  });

  return (
    <div className="min-w-0 space-y-5 py-4">
      <JournalNav current="/history" />
      <JournalHeading title={gameId && all.find(p => p.gameId === gameId)?.gameName || "Le journal"}
        description="Retrouve les parties, les tables et les bons souvenirs."
        actions={<>
          <Link href="/parties/nouvelle" className={buttonVariants()}><Plus className="size-4" />Enregistrer une partie</Link>
          <Link href="/parties/nouvelle?hors=1" className={buttonVariants({ variant: "outline" })}>Jeu hors collection</Link>
        </>} />
      <JournalMetrics items={[
        { value: stats.total, label: stats.total === 1 ? "partie" : "parties" },
        { value: stats.games, label: stats.games === 1 ? "jeu différent" : "jeux différents" },
        { value: stats.outside, label: "hors collection" },
      ]} />
      <JournalFilters query={query} />
      {!gameId && top.length > 0 && <details className="rounded-xl border bg-card px-4">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Top jeux joués · {top[0][1].name} en tête</summary>
        <ol className="mb-4 grid gap-3 sm:grid-cols-2">
          {top.map(([id, g]) => <li key={id} className="min-w-0">
            <Link href={"/history?" + new URLSearchParams({ jeu: id, ...(query ? { q: query } : {}) })} className="flex min-h-11 items-center justify-between gap-2 text-sm hover:underline">
              <span className="wrap-anywhere">{g.name}</span><b>×{g.count}</b>
            </Link>
            <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-teal" style={{ width: g.count / top[0][1].count * 100 + "%" }} /></div>
          </li>)}
        </ol>
      </details>}
      {!plays.length ? <EmptyState icon={CalendarDays}
        title={all.length ? "Aucune partie pour cette sélection." : "Aucune partie enregistrée"}
        description={all.length ? "Essaie un autre jeu, un prénom, une soirée, ou retire les filtres." : "Ton journal grandira au fil des parties."}
        action={all.length ? <Link href="/history" className={buttonVariants({ variant: "outline" })}>Toutes les parties</Link> : <Link href="/parties/nouvelle" className={buttonVariants()}>Enregistrer une partie</Link>} />
        : <JournalTimeline key={url(target.current) + (target.target ?? "")} plays={target.plays} focusId={target.target} action={deletePlayAction} />}
      {target.pages > 1 && <nav aria-label="Pages du journal" className="flex items-center justify-between gap-3">
        {target.current > 1 ? <Link className={buttonVariants({ variant: "outline" })} href={url(target.current - 1)}>Plus récentes</Link> : <span />}
        <span className="text-sm font-semibold tabular-nums">{target.current} / {target.pages}</span>
        {target.current < target.pages ? <Link className={buttonVariants({ variant: "outline" })} href={url(target.current + 1)}>Plus anciennes</Link> : <span />}
      </nav>}
    </div>
  );
}
