import { timeLabel } from "@/lib/live-turn";
import Link from "next/link";
import { Plus, Trophy } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { DeletePlayButton } from "@/components/game/game-play-controls";
import { deletePlayAction } from "../library/[id]/actions";
import { dayOfMonth, groupPlaysByMonth, journalStats } from "@/lib/play-journal";
import { journalTimeline } from "@/server/history";
import { pageTitle } from "@/lib/page-title";
import { contextLinks } from "@/lib/owner-nav";

export const metadata = { title: pageTitle("Journal") };

const contexts = { SOLO: "Solo", MAISON: "À la maison", SOIREE: "Soirée", EXTERIEUR: "Ailleurs" };
const filters = [["", "Toutes"], ["hors", "Hors collection"], ["soirees", "Soirées"], ["notes", "Avec souvenir"]];

type Props = { searchParams: Promise<{ filtre?: string; jeu?: string; partie?: string; page?: string }> };

export default async function HistoryPage({ searchParams }: Props) {
  const { filtre, jeu, partie, page } = await searchParams;
  const all = await journalTimeline();
  const scope = filters.find(([id]) => id === filtre)?.[0] ?? "";
  const plays = all.filter(p => jeu ? p.gameId === jeu :
    scope === "hors" ? p.outside : scope === "soirees" ? !!p.night :
    scope === "notes" ? !!p.memory : true);
  const stats = journalStats(plays);
  const counts = new Map<string, { name: string; count: number }>();
  for (const p of plays) {
    const row = counts.get(p.gameId) ?? { name: p.gameName, count: 0 };
    row.count++;
    counts.set(p.gameId, row);
  }
  const top = [...counts].sort((a, b) => b[1].count - a[1].count).slice(0, 10);
  const pages = Math.ceil(plays.length / 30);
  const target = partie ? plays.findIndex(p => p.id === partie) : -1;
  const current = target >= 0 ? Math.floor(target / 30) + 1 : Math.max(1, Math.min(pages, Math.floor(Number(page)) || 1));
  const months = groupPlaysByMonth(plays.slice((current - 1) * 30, current * 30));
  const url = (n: number) => "/history?" + new URLSearchParams({
    ...(jeu ? { jeu } : { filtre: scope }), page: String(n),
  });

  return (
    <div className="space-y-5 py-5">
      <header className="space-y-5 rounded-3xl bg-cherry p-5 text-[#fff9ed] sm:p-7">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-bold tracking-wider text-cream uppercase">Historique</span>
        </div>
        <h1 className="font-serif text-4xl wrap-anywhere">{jeu && plays.length ? plays[0].gameName : "Le journal"}</h1>
        <dl className="grid grid-cols-3 gap-3">
          {[[stats.total, stats.total === 1 ? "partie" : "parties"], [stats.games, stats.games === 1 ? "jeu" : "jeux"], [stats.outside, "hors collection"]].map(([value,label]) =>
            <div key={label} className="flex flex-col-reverse border-t border-white/25 pt-2">
              <dt className="text-sm">{label}</dt><dd className="font-serif text-3xl text-cream">{value}</dd>
            </div>)}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Link href="/parties/nouvelle" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-griotte px-4 font-semibold text-griotte-foreground"><Plus className="size-4" />Enregistrer une partie</Link>
          <Link href="/parties/nouvelle?hors=1" className="inline-flex min-h-11 items-center rounded-xl border border-white/40 px-4">Jeu hors collection</Link>
        </div>
      </header>
      <section aria-label="Suivre mes jeux" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {contextLinks["/history"].map(item => (
          <Link key={item.href} href={item.href} className="flex min-h-14 items-center justify-center rounded-xl border bg-card px-3 py-2 text-center text-sm font-semibold hover:bg-muted">{item.label}</Link>
        ))}
      </section>
      <nav aria-label="Filtrer les parties" className="flex flex-wrap gap-2">
        {filters.map(([id,label]) => <Link key={id} href={id ? "/history?filtre=" + id : "/history"}
          aria-current={!jeu && scope === id ? "page" : undefined}
          className="rounded-full border bg-card px-3 py-3 text-sm transition-colors aria-[current=page]:bg-griotte aria-[current=page]:text-griotte-foreground">{label}</Link>)}
      </nav>
      {!jeu && top.length > 0 && <details className="rounded-2xl border bg-card p-4">
        <summary className="cursor-pointer font-semibold">Top jeux joués · {top[0][1].name} en tête</summary>
        <ol className="mt-3 space-y-3">{top.map(([id,g]) =>
          <li key={id}><Link href={`/history?jeu=${id}`} className="flex justify-between gap-2 py-1"><span className="truncate">{g.name}</span><b>×{g.count}</b></Link>
            <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-[#d68c35]" style={{ width: g.count / top[0][1].count * 100 + "%" }} /></div>
          </li>)}</ol>
      </details>}
      {!plays.length && <p className="rounded-2xl bg-card p-6">{all.length ? "Aucune partie pour cette sélection." : "Aucune partie enregistrée"}</p>}
      <div key={url(current)} className="space-y-6 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1">
        {months.map(month => <section key={month.key}>
          <h2 className="mb-3 font-serif text-2xl">{month.label}</h2>
          <ul className="grid gap-3 lg:grid-cols-2">{month.plays.map(p =>
            <li key={p.id} id={`partie-${p.id}`} aria-current={p.id === partie ? "location" : undefined} className="scroll-mt-24 rounded-2xl border bg-card p-4 aria-[current=location]:ring-2 aria-[current=location]:ring-[#d68c35]">
              <div className="flex items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
                  {p.imageUrl || p.thumbnailUrl ? <GameImage imageUrl={p.imageUrl} thumbnailUrl={p.thumbnailUrl} sizes="56px" /> : <GamePlaceholder name={p.gameName} size="sm" className="size-full" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{dayOfMonth(p.playedAt)} · {p.night?.title ?? contexts[p.context]}{p.outside && " · Hors collection"}</p>
                  <Link href={p.night ? `/nights/${p.night.id}` : p.outside ? `/history?jeu=${p.gameId}` : `/library/${p.gameId}?onglet=parties`} className="font-semibold wrap-anywhere hover:underline">{p.gameName}</Link>
                </div>
                
              </div>
              {p.scores.length ? <ul className="mt-3 flex flex-wrap gap-2">{p.scores.map(s =>
                <li key={s.player.name} className={s.won ? "inline-flex items-center gap-1 rounded-lg bg-griotte px-2 py-1 text-sm text-griotte-foreground" : "rounded-lg bg-muted px-2 py-1 text-sm"}>
                  {s.won && <Trophy aria-label="Victoire" className="size-4" />}{s.player.name}{s.score !== null && ` · ${s.score}`}
                </li>)}</ul> : p.playersCount ? <p className="mt-2 text-sm">{p.playersCount} à table</p> : null}
              {p.durationSeconds !== null && <p className="mt-3 text-sm text-muted-foreground tabular-nums">
                Temps de jeu · {timeLabel(p.durationSeconds)}
                {p.roundCount && ` · ${p.roundCount} manche${p.roundCount > 1 ? "s" : ""}`}
              </p>}
              {p.memory && <blockquote className="mt-3 border-l-2 border-[#d68c35] pl-3 font-serif text-lg whitespace-pre-wrap wrap-anywhere">{p.memory}</blockquote>}
              {p.outside && <Link className="mt-3 block text-sm underline" href={"/listes?liste=achats&q=" + encodeURIComponent(p.gameName)}>J’ai acheté ce jeu</Link>}
              {p.attached && <Link className="mt-3 block text-sm underline" href="/listes?liste=achats">Partie rattachée · Gérer</Link>}
              {p.outside && <details className="mt-2 text-sm">
                <summary className="cursor-pointer py-2 text-muted-foreground">Retirer du journal</summary>
                <div className="flex items-center justify-between gap-2">Supprimer cette partie et ses scores ?
                  <DeletePlayButton playId={p.id} gameId={p.gameId} action={deletePlayAction} />
                </div>
              </details>}
              {p.outside && <Link href={`/parties/nouvelle?jeu=${p.gameId}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium"><Plus className="size-4" />Rejouer</Link>}
            </li>)}</ul>
        </section>)}
      </div>
      {pages > 1 && <nav aria-label="Pages du journal" className="flex justify-between gap-3">
        {current > 1 && <Link href={url(current-1)}>Plus récentes</Link>}
        <span>{current} / {pages}</span>
        {current < pages && <Link href={url(current+1)}>Plus anciennes</Link>}
      </nav>}
    </div>
  );
}
