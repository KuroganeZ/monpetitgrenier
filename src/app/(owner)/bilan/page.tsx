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
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { computeInsights, type Insight } from "@/lib/insights";
import { cn } from "@/lib/utils";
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
    "collection-exploree": TrendingUp,
  };

const TONE_STYLES: Record<Insight["tone"], string> = {
  positif:
    "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40",
  action:
    "border-mustard-200 bg-mustard-50 dark:border-mustard-900 dark:bg-mustard-950/40",
  neutre: "border-border bg-card",
};

const TONE_ICON: Record<Insight["tone"], string> = {
  positif: "text-emerald-600 dark:text-emerald-400",
  action: "text-mustard-600 dark:text-mustard-400",
  neutre: "text-muted-foreground",
};

export default async function BilanPage() {
  const [games, stats, playDates] = await Promise.all([
    listGames({ wishlist: false }),
    getPlayAggregates(),
    listPlayDates(),
  ]);

  const insights = computeInsights(
    games
      .filter((g) => g.parentGameId == null)
      .map((g) => ({
        id: g.id,
        name: g.name,
        priceCents: g.personalNote?.priceCents ?? null,
        typeNames: g.types.map((t) => t.name),
        playCount: stats.get(g.id)?.playCount ?? 0,
        playedBefore: g.playedBefore,
      })),
    playDates,
  );

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <Lightbulb className="size-7 text-mustard-600" />
          Bilan
        </h1>
        <p className="text-muted-foreground">
          Ce que ta collection et tes parties racontent.
        </p>
      </header>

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

      <p className="text-xs text-muted-foreground">
        Calculé à partir de ton journal de parties et des prix d&apos;achat
        saisis. Les extensions ne sont pas comptées séparément.
      </p>
    </div>
  );
}
