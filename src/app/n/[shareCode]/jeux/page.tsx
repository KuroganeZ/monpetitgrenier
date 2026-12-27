// Liste des jeux d'une soirée, pour les invités. Publique, sans compte.
//
// Cartes COMPACTES : chaque jeu tient en quelques lignes et ouvre sa
// propre fiche. Auparavant cette page empilait N fiches complètes (image,
// quatre cartes de stats, description entière, règles dépliables), ce qui la rendait interminable dès trois jeux — la vraie
// douleur des invités n'était pas la fiche, c'était cette liste.

import type { Metadata } from "next";
import Link from "next/link";
import { CoverFlight } from "@/components/game/cover-flight";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Dices,
  Gamepad2,
  PenLine,
  Puzzle,
  Users,
} from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { TagBadge } from "@/components/game/tag-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";
import { getNightForGuest, type NightWithDetails } from "@/server/nights";
import { listRulesMaterial } from "@/server/rules-material";
import { NO_MATERIAL } from "@/lib/night-prep";
import { GuestGameLinks, guestGameHrefs } from "@/components/night/guest-game-links";
import { formatDuration, formatPlayers } from "@/lib/format-game";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Jeux de la soirée — Mon Petit Grenier",
};

type Props = { params: Promise<{ shareCode: string }> };

export default async function NightGamesPage({ params }: Props) {
  const { shareCode } = await params;

  // Anti-hammering (par shareCode, sans IP — RGPD). Le quota est donc
  // PARTAGÉ par toute la tablée. C'est exactement cette page qu'on ouvre
  // et referme en boucle pour se décider : 60/min renvoyait « page
  // introuvable » au pire moment, et l'invité concluait que le lien était
  // cassé.
  const rl = checkRateLimit(`jeux:${shareCode}`, {
    limit: 300,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return (
      <RateLimited
        retryAfterMs={rl.retryAfterMs}
        backHref={`/n/${shareCode}`}
        backLabel="Retour à la soirée"
      />
    );
  }

  const night = await getNightForGuest(shareCode);
  if (!night) notFound();

  const count = night.nightGames.length;
  const material = await listRulesMaterial(night.nightGames.map(ng => ng.game.id));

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
          {night.title} · {count} jeu{count > 1 ? "x" : ""}. Touche un jeu pour
          voir sa fiche et ses règles.
        </p>
      </header>

      {count === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="Aucun jeu pour le moment"
          description="L'organisateur n'a pas encore proposé de jeu pour cette soirée."
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {night.nightGames.map((ng) => {
            const links = guestGameHrefs(shareCode, ng.game.id, material.get(ng.game.id) ?? NO_MATERIAL);
            return (
              <li key={ng.id}>
                <GameRow game={ng.game} shareCode={shareCode} />
                <div className="px-3 pb-3 sm:px-4">
                  <GuestGameLinks gameName={ng.game.name} detailHref={links.detail} rulesHref={links.rules} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

type FicheGame = NightWithDetails["nightGames"][number]["game"];

/** Une ligne de la liste : l'essentiel pour choisir, rien de plus. */
function GameRow({
  game,
  shareCode,
}: {
  game: FicheGame;
  shareCode: string;
}) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const ownedExtensions = (game.extensions ?? []);

  return (
    <Link
      href={`/n/${shareCode}/jeux/${game.id}`}
      // La boîte vole jusqu'à la fiche (cf. CoverFlightTracker).
      data-cover-id={game.id}
      // min-h-16 : cible tactile confortable, on consulte debout.
      className="flex min-h-16 items-center gap-3 p-3 transition active:bg-muted/50 sm:gap-4 sm:p-4"
    >
      {game.imageUrl ?? game.thumbnailUrl ? (
        <span className="relative size-14 shrink-0 overflow-hidden rounded-lg sm:size-16">
          <CoverFlight gameId={game.id}>
            <span className="absolute inset-0">
              <GameImage
                imageUrl={game.imageUrl}
                thumbnailUrl={game.thumbnailUrl}
                sizes="64px"
              />
            </span>
          </CoverFlight>
        </span>
      ) : (
        <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-mustard-50 to-mustard-100 text-mustard-700 dark:from-mustard-300/15 dark:to-mustard-300/5 dark:text-mustard-300 sm:size-16">
          <Dices className="size-6 opacity-60" />
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex items-center gap-1.5 font-semibold leading-tight">
          {game.parentGame ? (
            <Puzzle
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-label={`Extension de ${game.parentGame.name}`}
            />
          ) : null}
          <span className="truncate">{game.name}</span>
        </p>

        {/* Stats de décision sur une seule ligne : c'est ce qui permet de
            choisir sans ouvrir la fiche. */}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" />
            {formatPlayers(game.minPlayers, game.maxPlayers)}
          </span>
          {duration ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {duration}
            </span>
          ) : null}
          {game.complexity != null ? (
            <span className="inline-flex items-center gap-1">
              <PenLine className="size-3" />
              {game.complexity.toFixed(1)}
            </span>
          ) : null}
        </p>

        {ownedExtensions.length > 0 ? (
          <p className="truncate text-xs text-muted-foreground">
            Avec {ownedExtensions.map((e) => e.name).join(", ")}
          </p>
        ) : null}

        {game.types.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {game.types.slice(0, 3).map((t) => (
              <TagBadge key={t.id} tag={t} size="sm" />
            ))}
          </div>
        ) : null}
      </div>

      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
