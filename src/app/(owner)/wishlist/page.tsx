// Page Wishlist — liste les jeux que le propriétaire suit pour les acheter
// ou les emprunter plus tard.
//
// Diffère de /library :
//   - n'affiche QUE les jeux où wishlist = true (pas de toggle status)
//   - bouton "Ajouter" pré-coche le statut wishlist dans le formulaire
//     (via query param ?wishlist=1)
//
// Le reste (filtres recherche/joueurs/durée/complexité/type) est identique.

import Link from "next/link";
import { Bookmark, Plus, SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GameCard } from "@/components/game/game-card";
import {
  LibraryFilters,
  type LibraryFilterValues,
} from "@/components/game/library-filters";
import { listGames, type GameWithNote } from "@/server/games";
import { listGameTypes } from "@/server/game-types";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readNumberParam(
  v: string | string[] | undefined,
): number | null {
  if (typeof v !== "string" || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function readStringParam(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : "";
}

function applyFilters(
  games: GameWithNote[],
  f: LibraryFilterValues,
): GameWithNote[] {
  return games.filter((g) => {
    if (f.q) {
      const needle = f.q.toLowerCase();
      const haystack = [g.name, g.description, g.publisher, g.designer]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    if (f.players != null) {
      if (g.minPlayers > f.players || g.maxPlayers < f.players) return false;
    }
    if (f.maxDuration != null) {
      const dur = g.durationMax ?? g.durationMin;
      if (dur != null && dur > f.maxDuration) return false;
    }
    if (f.maxComplexity != null) {
      if (g.complexity != null && g.complexity > f.maxComplexity) return false;
    }
    if (f.typeId != null) {
      if (!g.types.some((t) => t.id === f.typeId)) return false;
    }
    return true;
  });
}

export default async function WishlistPage({ searchParams }: Props) {
  const sp = await searchParams;
  const filters: LibraryFilterValues = {
    q: readStringParam(sp.q),
    players: readNumberParam(sp.players),
    maxDuration: readNumberParam(sp.maxDuration),
    maxComplexity: readNumberParam(sp.maxComplexity),
    typeId: readStringParam(sp.typeId) || null,
    // status n'est pas exposé dans l'UI ici (on est forcément en wishlist),
    // mais on garde le type cohérent avec /library.
    status: "wishlist",
  };

  const [allGames, allTypes] = await Promise.all([
    listGames({ wishlist: true }),
    listGameTypes(),
  ]);
  const filtered = applyFilters(allGames, filters);
  const hasAnyFilter =
    filters.q !== "" ||
    filters.players != null ||
    filters.maxDuration != null ||
    filters.maxComplexity != null ||
    filters.typeId != null;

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
