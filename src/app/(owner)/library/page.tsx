// Page bibliothèque — liste des jeux possédés (la wishlist a sa propre
// page /wishlist).
//
// Les filtres viennent des query params, parsés par parseLibraryFilters.
// Le filtrage est appliqué côté serveur en JS post-fetch (volume < 200
// jeux, donc inutile de complexifier Prisma where).
//
// Vue : grille de GameCard (défaut) ou table dense via le toggle dans
// LibraryFilters (?view=table).

import Link from "next/link";
import { Library, Plus, SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GameCard } from "@/components/game/game-card";
import { LibraryFilters } from "@/components/game/library-filters";
import { LibraryTable } from "@/components/game/library-table";
import {
  applyLibraryFilters,
  hasActiveFilters,
  parseLibraryFilters,
} from "@/lib/library-filters";
import { listGames } from "@/server/games";
import { listGameTypes } from "@/server/game-types";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LibraryPage({ searchParams }: Props) {
  const sp = await searchParams;
  // On force status="owned" pour cette page (statut implicite, pas de UI).
  const filters = { ...parseLibraryFilters(sp), status: "owned" as const };

  const [allGames, allTypes] = await Promise.all([
    listGames({ wishlist: false }),
    listGameTypes(),
  ]);
  const filtered = applyLibraryFilters(allGames, filters);
  const hasAnyFilter = hasActiveFilters(filters);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Ma bibliothèque
          </h1>
          <p className="mt-1 text-muted-foreground">
            {hasAnyFilter
              ? `${filtered.length} sur ${allGames.length} jeu${
                  allGames.length > 1 ? "x" : ""
                }`
              : `${allGames.length} jeu${
                  allGames.length > 1 ? "x" : ""
                } dans ta collection`}
          </p>
        </div>

        <Link href="/library/new" className={buttonVariants({ size: "lg" })}>
          <Plus />
          Ajouter à ma bibliothèque
        </Link>
      </div>

      {allGames.length > 0 ? (
        <LibraryFilters
          initial={filters}
          availableTypes={allTypes}
          hideStatusToggle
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
              Ajouter à ma bibliothèque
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
        <LibraryTable games={filtered} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}
