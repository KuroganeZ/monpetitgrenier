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
import { ProposeToNightButton } from "@/components/library/propose-to-night-button";
import { TonightRandom } from "@/components/library/tonight-random";
import { TonightSheet } from "@/components/library/tonight-sheet";
import { formatPlayers } from "@/lib/format-game";
import {
  explainPick,
  isIdealTonight,
  tonightSummary,
  tonightTimeLabel,
  type PickReason,
  type TonightGame,
  type TonightQuery,
} from "@/lib/tonight";
import { cn } from "@/lib/utils";

/**
 * Couleur de la raison selon sa nature (cf. explainPick), en étiquette
 * comme les statuts des boîtes. « Jamais sorti » prend l'aplat moutarde
 * cerné d'encre de l'étiquette « À jouer » : c'est le même fait.
 */
const REASON_STYLES: Record<PickReason["kind"], string> = {
  decouverte:
    "border border-ink bg-mustard-300 text-ink dark:border-mustard-300",
  // Le vermillon des coups de cœur, comme le cœur sur les boîtes.
  "coup-de-coeur":
    "bg-vermillon-100 text-vermillon-800 dark:bg-vermillon-300/15 dark:text-vermillon-200",
  amortir:
    "bg-mustard-100 text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-200",
  dormant:
    "bg-ardoise-100 text-ardoise-800 dark:bg-ardoise-300/15 dark:text-ardoise-200",
  recent: "bg-muted text-muted-foreground",
  "valeur-sure":
    "bg-sapin-100 text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-200",
};

/** Jeux affichés : au-delà, ce n'est plus une recommandation. */
const MAX_RESULTS = 12;

export type TonightResult = TonightGame & {
  imageUrl: string | null;
  thumbnailUrl: string | null;
};

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  query: TonightQuery;
  results: TonightResult[];
  defaultPlayers: number | null;
  /** Prochaine soirée : chaque jeu peut y être proposé d'un toucher. */
  nextNight?: { id: string; title: string; gameIds: string[] } | null;
  proposeAction?: (nightId: string, gameId: string) => Promise<ActionResult>;
};

export function TonightResults({
  query,
  results,
  defaultPlayers,
  nextNight = null,
  proposeAction,
}: Props) {
  const shown = results.slice(0, MAX_RESULTS);

  return (
    <section className="space-y-4" aria-labelledby="ce-soir">
      <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-mustard-100 px-4 py-3 text-ink dark:border-mustard-500 dark:bg-mustard-300/15 dark:text-mustard-50">
        <div className="min-w-0 flex-1">
          <h2
            id="ce-soir"
            className="font-heading text-lg font-bold leading-tight"
          >
            Ce soir
          </h2>
          <p className="truncate text-sm">
            {tonightSummary(query)} ·{" "}
            <strong>
              {results.length} jeu{results.length > 1 ? "x" : ""}
            </strong>
          </p>
        </div>
        <TonightSheet
          initial={query}
          defaultPlayers={defaultPlayers}
          variant="edit"
        />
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
          mascot="chercher"
          title="Rien ne colle à ces critères"
          description="Essaie avec plus de temps ou un autre niveau. Ou c'est le signe qu'il manque un jeu à ta collection."
        />
      ) : (
        <>
          {/* Parmi TOUS les jeux qui conviennent, pas seulement les premiers. */}
          {results.length > 1 ? (
            <TonightRandom
              picks={results.map((g) => {
                const time = tonightTimeLabel(g);
                return {
                  id: g.id,
                  name: g.name,
                  imageUrl: g.imageUrl,
                  thumbnailUrl: g.thumbnailUrl,
                  details: `${formatPlayers(g.minPlayers, g.maxPlayers)} joueurs${time ? ` · ${time}` : ""}`,
                  reason: explainPick(g).label,
                };
              })}
            />
          ) : null}
          <ol className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
            {shown.map((g, i) => {
              const reason = explainPick(g);
              const time = tonightTimeLabel(g);
              return (
                <li key={g.id} className="flex items-center gap-1 pr-3">
                  {/* Le lien couvre le jeu ; « Proposer » reste à côté, hors
                    du lien (un bouton dans un lien égare les lecteurs
                    d'écran). */}
                  <Link
                    href={`/library/${g.id}`}
                    className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 transition active:bg-muted/50 md:hover:bg-muted/40"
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
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10">
                      {(g.imageUrl ?? g.thumbnailUrl) ? (
                        <GameImage
                          imageUrl={g.imageUrl}
                          thumbnailUrl={g.thumbnailUrl}
                          sizes="48px"
                          fit="contain"
                        />
                      ) : (
                        <GamePlaceholder
                          name={g.name}
                          size="sm"
                          className="size-full"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="block truncate font-semibold">
                        {g.name}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span className="tabular-nums">
                          {formatPlayers(g.minPlayers, g.maxPlayers)} joueurs
                          {time ? ` · ${time}` : ""}
                        </span>
                        <span
                          className={cn(
                            "rounded-sm px-1.5 py-0.5 font-semibold",
                            REASON_STYLES[reason.kind],
                          )}
                        >
                          {reason.label}
                        </span>
                        {isIdealTonight(g, query.players) ? (
                          <span className="rounded-sm bg-sapin-100 px-1.5 py-0.5 font-semibold text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-200">
                            Idéal à {query.players}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                  {nextNight && proposeAction ? (
                    <ProposeToNightButton
                      night={nextNight}
                      gameId={g.id}
                      gameName={g.name}
                      alreadyProposed={nextNight.gameIds.includes(g.id)}
                      proposeAction={proposeAction}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
