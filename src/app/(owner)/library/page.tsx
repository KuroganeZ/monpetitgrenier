// Page bibliothèque — liste de tous les jeux du propriétaire.

import Link from "next/link";
import { Library, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GameCard } from "@/components/game/game-card";
import { listGames } from "@/server/games";

export default async function LibraryPage() {
  const games = await listGames();

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Ma bibliothèque
          </h1>
          <p className="mt-1 text-muted-foreground">
            {games.length} jeu{games.length > 1 ? "x" : ""} dans ta collection
          </p>
        </div>

        <Link
          href="/library/new"
          className={buttonVariants({ size: "lg" })}
        >
          <Plus />
          Ajouter un jeu
        </Link>
      </div>

      {games.length === 0 ? (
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
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}
