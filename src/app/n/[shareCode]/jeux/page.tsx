// Page de référence read-only : liste tous les jeux d'une soirée avec leur
// fiche (infos + description + règles) et un lien vers l'aide de jeu (mode
// table). Publique — comme /aide, sans compte : les invités consultent les
// jeux et leurs aides sans devoir rejoindre ni passer par les cards de vote.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Baby,
  BookOpen,
  Clock,
  Dices,
  Gamepad2,
  PenLine,
  Puzzle,
  Users,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { StatCard } from "@/components/game/stat-card";
import { TagBadge } from "@/components/game/tag-badge";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { EmptyState } from "@/components/shared/empty-state";
import { checkRateLimit } from "@/lib/rate-limit";
import { getNightForGuest, type NightWithDetails } from "@/server/nights";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Jeux de la soirée — Mon Petit Grenier",
};

type Props = { params: Promise<{ shareCode: string }> };

export default async function NightGamesPage({ params }: Props) {
  const { shareCode } = await params;

  // Anti-hammering (par shareCode, sans IP — RGPD). Route publique qui
  // touche la DB : 60 lectures/min par lien, largement assez pour une table.
  const rl = checkRateLimit(`jeux:${shareCode}`, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) notFound();

  const night = await getNightForGuest(shareCode);
  if (!night) notFound();

  const count = night.nightGames.length;

  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href={`/n/${shareCode}`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la soirée
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Jeux de la soirée
        </h1>
        <p className="text-sm text-muted-foreground">
          {night.title} · {count} jeu{count > 1 ? "x" : ""}. Consulte les fiches
          et les aides de jeu.
        </p>
      </header>

      {count === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="Aucun jeu pour le moment"
          description="L'organisateur n'a pas encore proposé de jeu pour cette soirée."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {night.nightGames.map((ng) => (
            <li key={ng.id}>
              <GameFiche game={ng.game} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type FicheGame = NightWithDetails["nightGames"][number]["game"];

function GameFiche({ game }: { game: FicheGame }) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const aideCode = game.playerAid?.shareCode ?? null;

  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <div className="flex gap-4 p-4">
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            loading="lazy"
            className="size-20 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <div className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 dark:from-amber-950 dark:to-amber-900 dark:text-amber-300">
            <Dices className="size-8 opacity-60" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="text-lg font-semibold leading-tight">
            {game.parentGame ? (
              <Puzzle
                className="mr-1 inline-block size-4 -translate-y-px text-muted-foreground"
                aria-label={`Extension de ${game.parentGame.name}`}
              />
            ) : null}
            {game.name}
          </h2>
          {game.parentGame ? (
            <p className="text-xs text-muted-foreground">
              Extension de {game.parentGame.name}
            </p>
          ) : null}
          {(() => {
            const owned = (game.extensions ?? []).filter((e) => !e.wishlist);
            return owned.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Extension{owned.length > 1 ? "s" : ""} dispo :{" "}
                {owned.map((e) => e.name).join(", ")}
              </p>
            ) : null;
          })()}
          {game.types.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {game.types.map((t) => (
                <TagBadge key={t.id} tag={t} size="sm" />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Stats : même grille que le Dialog owner/invité */}
      <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-4">
        <StatCard
          icon={Users}
          label="Joueurs"
          value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
          accent="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
        />
        <StatCard
          icon={Clock}
          label="Durée"
          value={duration ?? "—"}
          accent="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
        />
        <StatCard
          icon={PenLine}
          label="Complexité"
          value={
            game.complexity != null ? (
              <span className="inline-flex items-center gap-1.5">
                <ComplexityDots value={game.complexity} />
                <span className="text-xs text-muted-foreground">
                  {game.complexity.toFixed(1)}
                </span>
              </span>
            ) : (
              "—"
            )
          }
          accent="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
        />
        <StatCard
          icon={Baby}
          label="Âge"
          value={game.minAge != null ? `${game.minAge}+` : "—"}
          accent="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        />
      </div>

      {game.description ? (
        <p className="whitespace-pre-line px-4 pt-4 text-sm leading-relaxed text-foreground">
          {game.description}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 p-4">
        {game.rules ? (
          <details className="rounded-lg border bg-muted/30 p-3">
            <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Règles
            </summary>
            <div className="pt-2">
              <MarkdownContent value={game.rules} />
            </div>
          </details>
        ) : null}

        {aideCode ? (
          <a
            href={`/aide/${aideCode}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <BookOpen className="size-4" />
            Aide de jeu (règles rapides)
          </a>
        ) : (
          <p className="text-xs italic text-muted-foreground">
            Pas d&apos;aide de jeu pour ce jeu.
          </p>
        )}
      </div>
    </article>
  );
}
