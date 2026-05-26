// Page Wishlist — liste les jeux que le propriétaire suit pour les acheter
// ou les emprunter plus tard.
//
// Diffère de /library :
//   - n'affiche QUE les jeux où wishlist = true (pas de toggle status)
//   - bouton "Ajouter" pré-coche le statut wishlist dans le formulaire
//     (via query param ?wishlist=1)
//
// Le reste (filtres, vue grid/table) est mutualisé via lib/library-filters
// et les composants LibraryFilters / LibraryTable.

import Link from "next/link";
import { Bookmark, Plus, SearchX } from "lucide-react";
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

export default async function WishlistPage({ searchParams }: Props) {
  const sp = await searchParams;
  // On force status="wishlist" pour cette page (statut implicite, pas de UI).
  const filters = {
    ...parseLibraryFilters(sp),
    status: "wishlist" as const,
  };

  const [allGames, allTypes] = await Promise.all([
    listGames({ wishlist: true }),
    listGameTypes(),
  ]);
  const filtered = applyLibraryFilters(allGames, filters);
  const hasAnyFilter = hasActiveFilters(filters);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Ma wishlist</h1>
          <p className="mt-1 text-muted-foreground">
            {hasAnyFilter
              ? `${filtered.length} sur ${allGames.length} jeu${
                  allGames.length > 1 ? "x" : ""
                }`
              : allGames.length === 0
                ? "Aucun jeu pour l'instant"
                : `${allGames.length} jeu${
                    allGames.length > 1 ? "x" : ""
                  } à suivre`}
          </p>
        </div>

        <Link
          href="/library/new?wishlist=1"
          className={buttonVariants({ size: "lg" })}
        >
          <Plus />
          Ajouter à la wishlist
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
          icon={Bookmark}
          title="Aucun jeu dans ta wishlist"
          description="Ajoute les jeux que tu aimerais avoir un jour pour les suivre ici."
          action={
            <Link
              href="/library/new?wishlist=1"
              className={buttonVariants({ size: "default" })}
            >
              <Plus />
              Ajouter à la wishlist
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
