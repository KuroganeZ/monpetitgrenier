// « Bilan » — ce que la collection et le journal racontent.
//
// Observations calculées par lib/insights (règles pures, zéro IA). La
// page ne fait qu'afficher : aucune logique métier ici.
//
// Les extensions sont exclues du décompte, comme partout ailleurs : on
// ne joue pas une extension seule, elle fausserait le « X % de ta
// collection a servi ».

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Lightbulb,
  Moon,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import {
  computeInsights,
  partingCandidates,
  type Insight,
  type InsightGame,
} from "@/lib/insights";
import { cn } from "@/lib/utils";
import { groupPlaysByMonth } from "@/lib/play-journal";
import { listGames } from "@/server/games";
import { getPlayAggregates, listPlayDates } from "@/server/plays";

export const metadata: Metadata = {
  title: "Bilan — Mon Petit Grenier",
};

/** Icône par nature d'observation. */
const ICONS: Record<Insight["id"], React.ComponentType<{ className?: string }>> =
  {
    "argent-dormant": Wallet,
    "meilleur-investissement": Sparkles,
    rythme: TrendingUp,
    "style-delaisse": Lightbulb,
    "collection-dormante": Moon,
    "collection-exploree": TrendingUp,
  };

const TONE_STYLES: Record<Insight["tone"], string> = {
  positif:
    "border-sapin-200 bg-sapin-50 dark:border-sapin-300/35 dark:bg-sapin-300/10",
  action:
    "border-mustard-200 bg-mustard-50 dark:border-mustard-300/35 dark:bg-mustard-300/10",
  neutre: "border-border bg-card",
};

const TONE_ICON: Record<Insight["tone"], string> = {
  positif: "text-sapin-600 dark:text-sapin-400",
  action: "text-mustard-600 dark:text-mustard-400",
  neutre: "text-muted-foreground",
};

export default async function BilanPage() {
  const [games, stats, playDates] = await Promise.all([
    listGames(),
    getPlayAggregates(),
    listPlayDates(),
  ]);

  const months = groupPlaysByMonth(playDates.map(playedAt => ({ playedAt }))).slice(0, 6).reverse();
  const peak = Math.max(1, ...months.map(m => m.plays.length));
  const insightGames: InsightGame[] = games
    .filter((g) => g.parentGameId == null)
    .map((g) => ({
      id: g.id,
      name: g.name,
      priceCents: g.personalNote?.priceCents ?? null,
      typeNames: g.types.map((t) => t.name),
      playCount: stats.get(g.id)?.playCount ?? 0,
      playedBefore: g.playedBefore,
      lastPlayedAt: stats.get(g.id)?.lastPlayedAt ?? null,
      addedAt: g.createdAt,
      rating: g.personalNote?.rating ?? null,
    }));
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  const insights = computeInsights(insightGames, playDates, now);
  // Ceux qui pourraient partir : jamais un jeu prêté (il n'est pas là).
  const lentIds = new Set(games.filter((g) => g.loans.length > 0).map((g) => g.id));
  const candidates = partingCandidates(
    insightGames.filter((g) => !lentIds.has(g.id)),
    now,
  );

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title">
          <Lightbulb className="size-7 text-mustard-600" />
          Bilan
        </h1>
        <p className="text-muted-foreground">
          Ce que ta collection et tes parties racontent.
        </p>
      </header>

      {months.length > 0 && (
        <section className="rounded-3xl bg-[#123d35] p-5 text-[#fff9ed]">
          <h2 className="font-serif text-3xl">Le rythme des parties</h2>
          <p className="mt-1 text-sm">Jusqu’à six derniers mois joués, jeux hors collection inclus.</p>
          <ol className="my-5 space-y-3">
            {months.map(m => <li key={m.key} className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0">{m.label}</span>
              <div className="h-2 flex-1 rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#ffcd83] motion-safe:animate-in motion-safe:fade-in" style={{ width: m.plays.length / peak * 100 + "%" }} />
              </div>
              <b>{m.plays.length}</b>
            </li>)}
          </ol>
          <Link className="inline-flex items-center gap-2 font-semibold text-[#ffcd83]" href="/history">Voir le journal <ArrowRight className="size-4" /></Link>
        </section>
      )}

      {insights.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Pas encore assez de matière"
          description="Ajoute quelques jeux et enregistre des parties — le bilan se remplira tout seul."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {insights.map((insight) => {
            const Icon = ICONS[insight.id];
            const card = (
              <div
                className={cn(
                  "flex h-full items-start gap-3 rounded-xl border p-4",
                  TONE_STYLES[insight.tone],
                  insight.gameId && "transition hover:shadow-md",
                )}
              >
                <Icon
                  className={cn("mt-0.5 size-5 shrink-0", TONE_ICON[insight.tone])}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-tight">{insight.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {insight.detail}
                  </p>
                </div>
                {insight.gameId ? (
                  <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                ) : null}
              </div>
            );
            return (
              <li key={insight.id}>
                {insight.gameId ? (
                  <Link href={`/library/${insight.gameId}`} className="block h-full">
                    {card}
                  </Link>
                ) : (
                  card
                )}
              </li>
            );
          })}
        </ul>
      )}

      {candidates.length > 0 ? (
        <section aria-labelledby="a-faire-voyager" className="space-y-2">
          <h2 id="a-faire-voyager" className="font-heading text-xl font-extrabold">
            À vendre ou à donner ?
          </h2>
          <p className="text-sm text-muted-foreground">
            Des jeux que tu as depuis plus d&apos;un an et qui ne sortent pas,
            ou qui ne t&apos;ont pas plu. Ils feraient peut-être des heureux
            ailleurs. Rien n&apos;est décidé ici : ouvre la fiche pour dire
            « Je m&apos;en suis séparé ».
          </p>
          <ul className="divide-y rounded-xl border bg-card">
            {candidates.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/library/${c.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="text-sm text-muted-foreground">{c.reason}</p>
                  </div>
                  {c.priceCents ? (
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      payé {Math.round(c.priceCents / 100)} €
                    </span>
                  ) : null}
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Calculé à partir de ton journal de parties et des prix d&apos;achat
        saisis. Les extensions ne sont pas comptées séparément.
      </p>
    </div>
  );
}
