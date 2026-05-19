// Page bibliothèque — liste de tous les jeux du propriétaire, filtrables.
//
// Les filtres sont des query params (q, players, maxDuration, maxComplexity).
// On fetch tous les jeux puis on filtre en JS — le volume reste petit
// (< 100 jeux typiquement) donc inutile de filtrer en SQL.

import Link from "next/link";
import { Library, Plus, SearchX } from "lucide-react";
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

/** Lit un nombre depuis searchParams, retourne null si invalide ou absent. */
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
    if (f.status === "owned" && g.wishlist) return false;
    if (f.status === "wishlist" && !g.wishlist) return false;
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
      // On regarde la durée max (ou min si max absent). Si les deux sont absents,
      // on garde le jeu (pas d'info, pas d'exclusion).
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

export default async function LibraryPage({ searchParams }: Props) {
  const sp = await searchParams;
  const statusRaw = readStringParam(sp.status);
  const status: LibraryFilterValues["status"] =
    statusRaw === "owned" || statusRaw === "wishlist" ? statusRaw : "all";
  const filters: LibraryFilterValues = {
    q: readStringParam(sp.q),
    players: readNumberParam(sp.players),
    maxDuration: readNumberParam(sp.maxDuration),
    maxComplexity: readNumberParam(sp.maxComplexity),
    typeId: readStringParam(sp.typeId) || null,
    status,
  };

  const [allGames, allTypes] = await Promise.all([
    listGames(),
    listGameTypes(),
  ]);
  const filtered = applyFilters(allGames, filters);
  const hasAnyFilter =
    filters.q !== "" ||
    filters.players != null ||
    filters.maxDuration != null ||
    filters.maxComplexity != null ||
    filters.typeId != null ||
    filters.status !== "all";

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
          Ajouter un jeu
        </Link>
      </div>

      {allGames.length > 0 ? (
        <LibraryFilters initial={filters} availableTypes={allTypes} />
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
