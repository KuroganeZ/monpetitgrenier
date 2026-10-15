// Page « Mes jeux » — collection ET wishlist, segmentées par le toggle
// Tout / Collection / Wishlist (?status=). L'ancienne page /wishlist
// redirige ici : une seule vue, une seule logique de filtres.
//
// Les filtres viennent des query params, parsés par parseLibraryFilters.
// Le filtrage est appliqué côté serveur en JS post-fetch (volume < 200
// jeux, donc inutile de complexifier Prisma where).
//
// Vue : grille de GameCard (défaut) ou table dense via le toggle dans
// LibraryFilters (?view=table).

import Link from "next/link";
import {
  Library,
  LibraryBig,
  Plus,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GameCard } from "@/components/game/game-card";
import { LibraryFilters } from "@/components/game/library-filters";
import { LibraryTable } from "@/components/game/library-table";
import {
  applyLibraryFilters,
  foldExtensionsUnderParents,
  hasActiveFilters,
  parseLibraryFilters,
  sortLibraryGames,
} from "@/lib/library-filters";
import { findOrphanExtensions } from "@/lib/extensions";
import { listGames } from "@/server/games";
import { listGameTypes } from "@/server/game-types";
import { getPlayAggregates } from "@/server/plays";
import { getRecommendationContext } from "@/server/recommendation-context";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LibraryPage({ searchParams }: Props) {
  const sp = await searchParams;
  const filters = parseLibraryFilters(sp);

  const [allGames, allTypes, playContext, playStats] = await Promise.all([
    listGames(),
    listGameTypes(),
    getRecommendationContext(),
    getPlayAggregates(),
  ]);
  const filtered = applyLibraryFilters(allGames, filters);
  // Extensions dont le jeu de base est visible : repliées dans son dépliant
  // (grille + table), pas d'entrée séparée. Une seule source pour les 2 vues.
  // Le tri vient APRÈS le repli : les extensions suivent leur parent, donc
  // seuls les jeux réellement affichés participent à l'ordre.
  const displayGames = sortLibraryGames(
    foldExtensionsUnderParents(filtered),
    filters.sort,
    playStats,
  );
  const hasAnyFilter = hasActiveFilters(filters);
  const ownedCount = allGames.filter((g) => !g.wishlist).length;
  // Extensions possédées sans leur jeu de base : injouables en l'état.
  // Calculé sur TOUTE la collection (pas la vue filtrée) — c'est une
  // anomalie de collection, pas un résultat de recherche.
  const orphans = findOrphanExtensions(
    allGames.map((g) => ({
      id: g.id,
      name: g.name,
      wishlist: g.wishlist,
      parentGameId: g.parentGameId,
    })),
  );

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      {/* Sur téléphone, les deux actions tenaient chacune une demi-ligne
          sous le titre. Elles passent à côté, en version courte. */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-semibold tracking-tight">Mes jeux</h1>
          <p className="mt-1 text-muted-foreground">
            {hasAnyFilter
              ? `${filtered.length} sur ${allGames.length} jeu${
                  allGames.length > 1 ? "x" : ""
                }`
              : `${ownedCount} jeu${ownedCount > 1 ? "x" : ""} en collection`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/shelf"
            aria-label="Vue étagère"
            className={buttonVariants({ variant: "outline" })}
          >
            <LibraryBig />
            <span className="hidden md:inline">Vue étagère</span>
          </Link>
          <Link href="/library/new" className={buttonVariants()}>
            <Plus />
            Ajouter<span className="hidden md:inline">&nbsp;un jeu</span>
          </Link>
        </div>
      </div>

      {orphans.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm dark:border-mustard-800 dark:bg-mustard-950/50">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-mustard-600 dark:text-mustard-400" />
          <div className="text-mustard-900 dark:text-mustard-200">
            <p className="font-medium">
              {orphans.length} extension{orphans.length > 1 ? "s" : ""} sans
              son jeu de base
            </p>
            <p className="mt-0.5">
              {orphans.map((o, i) => (
                <span key={o.extensionId}>
                  {i > 0 ? ", " : ""}
                  <Link
                    href={`/library/${o.extensionId}`}
                    className="underline underline-offset-2"
                  >
                    {o.extensionName}
                  </Link>
                  {o.parentName ? ` (il manque ${o.parentName})` : ""}
                </span>
              ))}
            </p>
          </div>
        </div>
      ) : null}

      {allGames.length > 0 ? (
        <LibraryFilters
          initial={filters}
          availableTypes={allTypes}
          resultCount={filtered.length}
        />
      ) : null}

      {allGames.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Aucun jeu pour le moment"
          description="Ajoute ton premier jeu pour commencer à construire ta collection."
          action={
            <Link
              href="/library/new"
              className={buttonVariants({ size: "default" })}
            >
              <Plus />
              Ajouter un jeu
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Aucun jeu ne correspond"
          description="Essaie d'élargir tes filtres ou de modifier ta recherche."
        />
      ) : filters.view === "table" ? (
        <LibraryTable games={displayGames} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayGames.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              neverPlayed={
                !game.wishlist && !playContext.playedAtLeastOnceIds.has(game.id)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
