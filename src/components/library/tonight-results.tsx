// Le résultat de « Ce soir ? » : la ludothèque triée pour ce soir.
//
// Un classement, pas une grille : le rang compte (le premier est la
// meilleure idée), et chaque jeu dit en une ligne POURQUOI il remonte
// (« Jamais sorti de sa boîte », « Pas sorti depuis 5 mois »). Cette
// phrase est trop longue pour tenir sur une couverture, d'où la liste.

import Link from "next/link";
import { SearchX, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TonightSheet } from "@/components/library/tonight-sheet";
import { formatPlayers } from "@/lib/format-game";
import {
  explainPick,
  tonightSummary,
  type PickReason,
  type TonightGame,
  type TonightQuery,
} from "@/lib/tonight";
import { cn } from "@/lib/utils";

/** Couleur de la raison selon sa nature (cf. explainPick). */
const REASON_STYLES: Record<PickReason["kind"], string> = {
  decouverte:
    "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  amortir:
    "bg-mustard-100 text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200",
  dormant: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  recent: "bg-muted text-muted-foreground",
  "valeur-sure":
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

/** Jeux affichés : au-delà, ce n'est plus une recommandation. */
const MAX_RESULTS = 12;

export type TonightResult = TonightGame & {
  imageUrl: string | null;
  thumbnailUrl: string | null;
};

type Props = {
  query: TonightQuery;
  results: TonightResult[];
  defaultPlayers: number | null;
};

export function TonightResults({ query, results, defaultPlayers }: Props) {
  const shown = results.slice(0, MAX_RESULTS);

  return (
    <section className="space-y-4" aria-labelledby="ce-soir">
      <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-mustard-100 px-4 py-3 text-ink dark:border-mustard-500 dark:bg-mustard-950 dark:text-mustard-50">
        <div className="min-w-0 flex-1">
          <h2 id="ce-soir" className="font-heading text-lg font-bold leading-tight">
            Ce soir
          </h2>
          <p className="truncate text-sm">
            {tonightSummary(query)} ·{" "}
            <strong>
              {results.length} jeu{results.length > 1 ? "x" : ""}
            </strong>
          </p>
        </div>
        <TonightSheet initial={query} defaultPlayers={defaultPlayers} variant="edit" />
        <Link
          href="/"
          aria-label="Revenir à toute la ludothèque"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <X />
        </Link>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Rien ne colle à ces critères"
          description="Essaie avec plus de temps ou un autre niveau. Ou c'est le signe qu'il manque un jeu à ta collection."
        />
      ) : (
        <ol className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {shown.map((g, i) => {
            const reason = explainPick(g);
            const minutes = g.durationMax ?? g.durationMin;
            return (
              <li key={g.id}>
                <Link
                  href={`/library/${g.id}`}
                  className="flex min-h-16 items-center gap-3 px-3 py-2.5 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  {/* Le rang : en tomate et en grand pour les trois
                      premières idées, discret ensuite. */}
                  <span
                    className={cn(
                      "w-5 shrink-0 text-center font-heading tabular-nums",
                      i < 3
                        ? "text-xl font-black text-primary"
                        : "text-sm text-muted-foreground",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-lg border-2 border-ink bg-muted dark:border-foreground/15">
                    {g.imageUrl ?? g.thumbnailUrl ? (
                      <GameImage
                        imageUrl={g.imageUrl}
                        thumbnailUrl={g.thumbnailUrl}
                        sizes="48px"
                      />
                    ) : (
                      <GamePlaceholder name={g.name} size="sm" className="size-full" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate font-semibold">{g.name}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {formatPlayers(g.minPlayers, g.maxPlayers)} joueurs
                        {minutes ? ` · ${minutes} min` : ""}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-px font-medium",
                          REASON_STYLES[reason.kind],
                        )}
                      >
                        {reason.label}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
