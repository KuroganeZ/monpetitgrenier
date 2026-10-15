// Page « Les oubliés » — la collection vue par sa dormance.
//
// Deux sections : les jeux jamais sortis (les plus anciennement possédés
// en tête) et ceux qu'on n'a pas revus depuis longtemps. Source : le
// journal Play, donc soirées ET parties du quotidien — un jeu sorti en
// solo un mardi soir ne remonte pas ici à tort.
//
// Les extensions sont exclues (cf. listDormantGames) : on ne joue pas une
// extension seule.

import type { Metadata } from "next";
import Link from "next/link";
import { CalendarOff, Ghost, Moon, PartyPopper, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { formatRelativeTime } from "@/lib/format-date";
import { listDormantGames, type DormantGame } from "@/server/games";

export const metadata: Metadata = {
  title: "Les oubliés — Mon Petit Grenier",
};

export default async function ForgottenPage() {
  const games = await listDormantGames();
  const never = games.filter((g) => g.lastPlayedAt == null);
  const dormant = games.filter((g) => g.lastPlayedAt != null);

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <Moon className="size-7 text-muted-foreground" />
          Les oubliés
        </h1>
        <p className="text-muted-foreground">
          {games.length === 0
            ? "Ta collection est vide."
            : never.length > 0
              ? `${never.length} jeu${never.length > 1 ? "x" : ""} jamais sorti${never.length > 1 ? "s" : ""} de sa boîte.`
              : "Tout est sorti au moins une fois. Beau travail."}
        </p>
      </header>

      {games.length === 0 ? (
        <EmptyState
          icon={Ghost}
          title="Rien à réveiller"
          description="Ajoute des jeux à ta collection pour voir lesquels dorment."
          action={
            <Link href="/library/new" className={buttonVariants()}>
              <Plus />
              Ajouter un jeu
            </Link>
          }
        />
      ) : (
        <>
          {never.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                <CalendarOff className="size-4" />
                Jamais sortis
              </h2>
              <ul className="divide-y rounded-xl bg-card shadow-xs">
                {never.map((g) => (
                  <DormantRow key={g.id} game={g} />
                ))}
              </ul>
            </section>
          ) : null}

          {dormant.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                <Moon className="size-4" />
                Pas revus depuis le plus longtemps
              </h2>
              <ul className="divide-y rounded-xl bg-card shadow-xs">
                {dormant.map((g) => (
                  <DormantRow key={g.id} game={g} />
                ))}
              </ul>
            </section>
          ) : null}

          {never.length === 0 ? (
            <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 p-4 text-sm italic text-muted-foreground">
              <PartyPopper className="size-4 shrink-0 text-mustard-600" />
              Aucun jeu jamais sorti — toute la collection a servi.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

function DormantRow({ game }: { game: DormantGame }) {
  const neverPlayed = game.lastPlayedAt == null;
  return (
    <li>
      <Link
        href={`/library/${game.id}`}
        className="flex items-center gap-3 px-4 py-3 transition active:bg-muted/50"
      >
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.thumbnailUrl ?? game.imageUrl}
            alt=""
            loading="lazy"
            className="size-12 shrink-0 rounded-md object-cover"
          />
        ) : (
          <GamePlaceholder
            name={game.name}
            size="sm"
            className="size-12 shrink-0 rounded-md"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{game.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {neverPlayed
              ? `Dans la collection depuis ${formatRelativeTime(game.addedAt)?.replace("il y a ", "")}`
              : `Dernière partie ${formatRelativeTime(game.lastPlayedAt)}`}
          </p>
        </div>
        {neverPlayed ? (
          <Badge
            variant="secondary"
            className="shrink-0 bg-violet-50 font-normal text-violet-700 dark:bg-violet-950 dark:text-violet-300"
          >
            Jamais sorti
          </Badge>
        ) : (
          <Badge variant="secondary" className="shrink-0 font-normal">
            {game.playCount} fois
          </Badge>
        )}
      </Link>
    </li>
  );
}
