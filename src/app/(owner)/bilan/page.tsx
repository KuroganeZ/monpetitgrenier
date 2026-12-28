// Bilan, composition « Synthèse » Club 57. Le journal et la collection
// donnent deux lectures différentes : activité sur la période choisie,
// pistes actionnables sur les boîtes actuellement possédées.
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, CalendarDays, Clock3, Dice5, LibraryBig, Lightbulb, Moon,
  Sparkles, Star, Target, TrendingUp, Users, Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { JournalHeading, JournalNav } from "@/components/journal/journal-chrome";
import { BoxThumb } from "@/components/lists/box-thumb";
import { buttonVariants } from "@/components/ui/button";
import { bilanPeriod, buildBilan, formatBilanTime, type BilanPeriod } from "@/lib/bilan";
import { computeInsights, partingCandidates, type Insight, type InsightGame } from "@/lib/insights";
import { loanAge } from "@/lib/loans";
import { defaultRetroYear } from "@/lib/retro";
import { cn } from "@/lib/utils";
import { getChallenges } from "@/server/challenges";
import { listGames } from "@/server/games";
import { getPlayAggregates, listBilanPlays } from "@/server/plays";

export const metadata: Metadata = {
  title: "Bilan — Mon Petit Grenier",
};

type Props = { searchParams: Promise<{ periode?: string }> };
const ICONS: Record<Insight["id"], React.ComponentType<{ className?: string }>> = {
  "argent-dormant": Wallet, "meilleur-investissement": Sparkles,
  rythme: TrendingUp, "style-delaisse": Lightbulb,
  "collection-dormante": Moon, "collection-exploree": TrendingUp,
};

function Metric({ icon: Icon, label, value, detail }: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string; value: string | number; detail: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
      <dt className="flex min-w-0 items-center gap-1.5 text-xs font-semibold sm:text-sm">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="wrap-anywhere">{label}</span>
      </dt>
      <dd className="mt-2 font-display wrap-anywhere text-3xl leading-none font-bold text-primary tabular-nums sm:text-4xl xl:text-5xl">{value}</dd>
      <dd className="mt-1 text-xs leading-snug text-muted-foreground">{detail}</dd>
    </div>
  );
}

function InsightAction({ icon: Icon, title, copy, href, label }: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string; copy: string; href: string; label: string;
}) {
  return <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
    <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-secondary text-secondary-foreground">
      <Icon className="size-5" aria-hidden />
    </span>
    <div className="min-w-0 flex-1">
      <h3 className="font-heading font-bold wrap-anywhere">{title}</h3>
      <p className="text-sm text-muted-foreground leading-snug">{copy}</p>
      <Link href={href} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline">
        {label} <ArrowRight className="size-4 shrink-0" aria-hidden />
      </Link>
    </div>
  </li>;
}

export default async function BilanPage({ searchParams }: Props) {
  const period = bilanPeriod((await searchParams).periode);
  const now = new Date();
  const [games, stats, plays, challenges] = await Promise.all([
    listGames(), getPlayAggregates(), listBilanPlays(), getChallenges(now),
  ]);
  const data = buildBilan(plays, period, now);
  const peak = Math.max(1, ...data.months.map(m => m.count));
  const chartRows = Array.from({ length: Math.ceil(data.months.length / 6) }, (_, i) => data.months.slice(i * 6, i * 6 + 6));
  const periods: { key: BilanPeriod; label: string }[] = [
    { key: "6", label: "6 derniers mois" }, { key: "3", label: "3 derniers mois" }, { key: "year", label: `Année ${data.year}` },
  ];
  const insightGames: InsightGame[] = games.filter(g => g.parentGameId == null && g.partedAt == null && g.journalKey == null).map(g => ({
    id: g.id, name: g.name, priceCents: g.personalNote?.priceCents ?? null,
    typeNames: g.types.map(t => t.name), playCount: stats.get(g.id)?.playCount ?? 0,
    playedBefore: g.playedBefore, lastPlayedAt: stats.get(g.id)?.lastPlayedAt ?? null,
    addedAt: g.createdAt, rating: g.personalNote?.rating ?? null,
  }));
  const insights = computeInsights(insightGames, plays.map(p => p.playedAt), now);
  const lentIds = new Set(games.filter(g => g.loans.length > 0).map(g => g.id));
  const candidates = partingCandidates(insightGames.filter(g => !lentIds.has(g.id)), now);
  const neverPlayed = insightGames.filter(g => g.playCount === 0 && !g.playedBefore).length;
  const playedUnrated = insightGames.filter(g => (g.playCount > 0 || g.playedBefore) && g.rating == null).length;
  const oldLoans = games.flatMap(g => g.loans).filter(l => loanAge(l.lentAt, now).overdue).length;
  const done = challenges.filter(c => c.done).length;
  const retroYear = defaultRetroYear(now);
  const measuredLabel = `${data.measured} sur ${data.total} partie${data.total !== 1 ? "s" : ""}`;

  return <div className="min-w-0 space-y-5 py-4">
    <JournalNav current="/bilan" />
    <JournalHeading title="Le bilan" description="Une vue claire de ton rythme de jeu et des actions utiles." />
    <nav aria-label="Période du bilan" className="flex flex-wrap gap-2">
      {periods.map(p => <Link key={p.key} href={`/bilan?periode=${p.key}`}
        aria-current={p.key === period ? "page" : undefined}
        className={cn("inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold", p.key === period ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
        {p.label}
      </Link>)}
    </nav>
    <dl aria-label="Activité sur la période" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" data-bilan-metrics>
      <Metric icon={Dice5} label="Parties" value={data.total} detail="enregistrées" />
      <Metric icon={Clock3} label="Temps de jeu" value={data.measured ? formatBilanTime(data.seconds) : "—"} detail={data.measured ? `${measuredLabel} chronométrées ou renseignées` : "Aucune durée renseignée"} />
      <Metric icon={LibraryBig} label="Jeux différents" value={data.distinct} detail="sur cette période" />
      <Metric icon={CalendarDays} label="Durée moyenne" value={data.averageSeconds === null ? "—" : formatBilanTime(data.averageSeconds)} detail={data.measured ? `sur les ${data.measured} durée${data.measured > 1 ? "s" : ""} renseignée${data.measured > 1 ? "s" : ""}` : "Aucune durée renseignée"} />
    </dl>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section aria-labelledby="rythme" className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="rythme" className="font-heading text-xl font-extrabold">Le rythme des parties</h2>
          <span className="rounded-full border bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">Mois par mois</span>
        </div>
        {data.total === 0 ? <EmptyState icon={Dice5} title="Aucune partie sur cette période" description="Ton rythme apparaîtra quand des parties seront enregistrées." action={<Link href="/parties/nouvelle" className={buttonVariants({ variant: "outline" })}>Enregistrer une partie</Link>} /> : <>
          <div className="mt-5 space-y-4" role="img" data-bilan-chart
            aria-label={`Parties par mois : ${data.months.map(m => `${m.fullLabel} : ${m.count}`).join(", ")}`}>
            {chartRows.map((row, i) => <div key={i} className="grid items-end gap-1.5 sm:gap-3" aria-hidden
              style={{ gridTemplateColumns: `repeat(${Math.min(data.months.length, 6)}, minmax(0, 1fr))` }}>
              {row.map(m => <div key={m.key} data-bilan-month={m.key} className="flex min-w-0 flex-col items-center gap-2">
                <b className="text-sm tabular-nums">{m.count}</b>
                <div className="flex h-28 w-full max-w-16 items-end rounded-t-lg bg-muted sm:h-36">
                  {m.count > 0 && <span className="w-full rounded-t-lg bg-teal" style={{ height: `${m.count / peak * 100}%` }} />}
                </div>
                <span className="text-[10px] font-semibold text-muted-foreground sm:text-xs">{m.label}</span>
              </div>)}
            </div>)}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Nombre de parties enregistrées, jeux hors collection inclus. Aucune estimation.{chartRows.length > 1 ? " Même échelle dans les deux rangées." : ""}</p>
          <Link className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline" href="/history">Voir le journal <ArrowRight className="size-4" aria-hidden /></Link>
        </>}
      </section>
      <section aria-labelledby="collection-pistes" className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="collection-pistes" className="font-heading text-xl font-extrabold">Ce que raconte ta collection</h2>
        <p className="mt-1 text-xs text-muted-foreground">Ta collection actuelle, indépendamment de la période choisie.</p>
        {!neverPlayed && !playedUnrated && !oldLoans ? <EmptyState icon={Lightbulb} title="Rien de pressant ici" description="Les pistes apparaissent avec les jeux à découvrir, les notes et les prêts." /> :
          <ul className="mt-4 divide-y">
            {neverPlayed > 0 && <InsightAction icon={LibraryBig} title={`${neverPlayed} jeu${neverPlayed > 1 ? "x" : ""} jamais sorti${neverPlayed > 1 ? "s" : ""}`} copy="Des boîtes qui attendent encore leur première partie." href="/oublies" label="Voir les jeux oubliés" />}
            {playedUnrated > 0 && <InsightAction icon={Star} title={`${playedUnrated} jeu${playedUnrated > 1 ? "x" : ""} joué${playedUnrated > 1 ? "s" : ""}, sans note`} copy="Commence par les jeux que tu connais déjà." href="/tri" label="Noter mes jeux" />}
            {oldLoans > 0 && <InsightAction icon={Users} title={`${oldLoans} prêt${oldLoans > 1 ? "s" : ""} depuis plus de 30 jours`} copy="Retrouve les boîtes encore chez tes amis." href="/listes?retard=1" label="Voir les prêts anciens" />}
          </ul>}
      </section>
    </div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <section aria-labelledby="top" className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="top" className="font-heading text-xl font-extrabold">Les plus joués</h2>
        {data.top.length ? <ol className="mt-2 divide-y">
          {data.top.map((entry, index) => <li key={entry.id}>
            <Link href={`/history?jeu=${encodeURIComponent(entry.id)}`} className="flex min-h-14 items-center gap-3 py-2 hover:underline">
              <span className="w-4 shrink-0 font-display text-xl font-bold text-primary tabular-nums">{index + 1}</span>
              <BoxThumb game={entry.game} px={40} />
              <span className="min-w-0 flex-1"><b className="block wrap-anywhere">{entry.game.name}</b><span className="block text-xs text-muted-foreground">Historique du jeu</span></span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{entry.count} partie{entry.count !== 1 ? "s" : ""}</span>
            </Link>
          </li>)}
        </ol> : <EmptyState icon={Dice5} title="Pas encore de jeu en tête" description="Enregistre une partie pour commencer le classement." />}
      </section>
      <section aria-labelledby="bilan-defis" className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="bilan-defis" className="font-heading text-xl font-extrabold">Tes défis</h2>
        <div className="mt-4 flex items-center gap-3">
          <Target className="size-8 shrink-0 text-teal" aria-hidden />
          <p className="font-display text-4xl leading-none font-bold tabular-nums text-primary">{done} / {challenges.length}</p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{done} défi{done !== 1 ? "s" : ""} accompli{done !== 1 ? "s" : ""} · {challenges.length - done} en cours.</p>
        <div role="progressbar" aria-label="Défis accomplis" aria-valuemin={0} aria-valuemax={challenges.length || 1} aria-valuenow={done} className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-teal" style={{ width: `${challenges.length ? done / challenges.length * 100 : 0}%` }} />
        </div>
        <Link href="/defis" className={cn(buttonVariants(), "mt-5")}>Voir les défis <ArrowRight className="size-4" aria-hidden /></Link>
      </section>
    </div>
    {insights.length > 0 && <details className="rounded-xl border bg-card p-4 sm:p-5">
      <summary className="min-h-11 cursor-pointer py-2 font-heading text-lg font-bold">Autres observations sur ta collection</summary>
      <ul className="grid gap-3 pt-2 sm:grid-cols-2">
        {insights.map(insight => {
          const Icon = ICONS[insight.id];
          const card = <div className="flex h-full items-start gap-3 rounded-lg border p-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1"><p className="font-semibold wrap-anywhere">{insight.title}</p><p className="mt-1 text-sm text-muted-foreground">{insight.detail}</p></div>
            {insight.gameId && <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />}
          </div>;
          return <li key={insight.id}>{insight.gameId ? <Link href={`/library/${insight.gameId}`} className="block h-full hover:bg-muted">{card}</Link> : card}</li>;
        })}
      </ul>
    </details>}
    {candidates.length > 0 && <section aria-labelledby="a-faire-voyager" className="space-y-2 rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="a-faire-voyager" className="font-heading text-xl font-extrabold">À vendre ou à donner ?</h2>
      <p className="text-sm text-muted-foreground">Des jeux possédés depuis plus d’un an qui ne sortent pas ou ne t’ont pas plu. Rien n’est décidé ici : ouvre leur fiche pour dire « Je m’en suis séparé ».</p>
      <ul className="divide-y">
        {candidates.map(c => <li key={c.id}><Link href={`/library/${c.id}`} className="flex min-h-11 items-center gap-3 py-3 hover:underline">
          <div className="min-w-0 flex-1"><p className="font-medium wrap-anywhere">{c.name}</p><p className="text-sm text-muted-foreground">{c.reason}</p></div>
          {c.priceCents ? <span className="shrink-0 text-sm text-muted-foreground tabular-nums">payé {Math.round(c.priceCents / 100)} €</span> : null}
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link></li>)}
      </ul>
    </section>}
    <section aria-labelledby="bilan-retro" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-secondary p-4 text-secondary-foreground sm:p-5">
      <div className="min-w-0"><p className="text-xs font-bold tracking-wider uppercase">Une page à part</p><h2 id="bilan-retro" className="mt-1 font-heading text-xl font-extrabold">Ta Rétro {retroYear}</h2><p className="mt-1 text-sm">Une histoire de ton année, pas un deuxième tableau de bord.</p></div>
      <Link href={`/retro/${retroYear}`} className={buttonVariants({ variant: "outline" })}>Revoir mon année <CalendarDays className="size-4" aria-hidden /></Link>
    </section>
    <p className="text-xs text-muted-foreground">Calculé à partir du journal de parties et des prix d’achat saisis. Les extensions ne sont pas comptées séparément dans les observations de collection. Le temps de jeu n’inclut que les durées renseignées.</p>
  </div>;
}
