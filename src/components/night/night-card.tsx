// Une soirée dans la liste, en billet : le talon de date à gauche, séparé
// par un pointillé, et à droite ce qu'il faut savoir d'un coup d'œil —
// qui vient (les personnages de ceux qui ont dit oui) et à quoi on joue
// (les boîtes proposées en miniature).
//
// La date reste un billet. La prochaine soirée est mise en avant par
// le ticket, sans ajouter une nouvelle couleur aux tokens Club 57.

import Link from "next/link";
import { MapPin } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatarStack } from "@/components/player/player-avatar";
import { hasNightStarted } from "@/lib/night-window";
import { nightTicketParts } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { NightSummary } from "@/server/nights";

type Props = {
  night: NightSummary;
  variant?: "next" | "upcoming" | "past";
};

export function NightCard({ night, variant = "upcoming" }: Props) {
  const { weekday, day, month, time } = nightTicketParts(night);
  const yesNames = night.participants
    .filter((p) => p.rsvp === "YES")
    .map((p) => p.name);
  const maybeCount = night.participants.filter(
    (p) => p.rsvp === "MAYBE",
  ).length;
  // Pendant le sondage, « oui » ne dirait pas à quelle date.
  const answered = night.participants.filter((p) => p.rsvp != null).length;
  const gamesCount = night._count.nightGames;
  const moreGames = gamesCount - night.nightGames.length;
  const isNext = variant === "next";
  const isPast = variant === "past";
  const hasStarted = hasNightStarted(night.date, new Date());

  return (
    <Link
      href={`/nights/${night.id}`}
      className={cn(
        "group flex h-full min-w-0 overflow-hidden rounded-xl border text-foreground transition-colors hover:bg-ticket/70 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
        isNext ? "bg-ticket" : "bg-card",
      )}
    >
      {/* Talon : la date se lit avant le titre. */}
      <span
        className={cn(
          "flex w-16 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-field px-1 py-3 text-center leading-none sm:w-20",
        )}
      >
        <span className="text-xs font-semibold uppercase tracking-wide">
          {weekday}
        </span>
        <span className="mt-1 font-heading text-3xl font-bold tabular-nums">
          {day}
        </span>
        <span className="mt-0.5 text-xs font-semibold uppercase">{month}</span>
        <span className="mt-2 text-xs font-bold tabular-nums">{time}</span>
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-2 px-3 py-3 sm:px-4">
        <span className="min-w-0">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {night.datePending ? "Sondage en cours" : isPast ? "Soirée passée" : hasStarted ? "En cours" : "À venir"}
          </span>
          <span
            className={cn(
              "block font-heading text-lg font-bold leading-tight [overflow-wrap:anywhere]",
            )}
          >
            {night.title}
          </span>
          {isNext && <span className="mt-1 block text-sm text-muted-foreground">
            {night.datePending ? "Consulter le sondage" : night.chosenProposalId ? "Jeu retenu" :
              gamesCount ? "Préparer la table" : "Proposer un premier jeu"}
          </span>}
          {night.location ? (
            <span
              className="mt-0.5 flex min-w-0 items-center gap-1 text-sm text-muted-foreground"
            >
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{night.location}</span>
            </span>
          ) : null}
        </span>

        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* Qui vient : les personnages, puis le compte en toutes lettres
              (la pile seule ne dit rien à un lecteur d'écran). */}
          <span className="flex flex-wrap items-center gap-2 text-sm">
            {yesNames.length > 0 && !night.datePending ? (
              <PlayerAvatarStack names={yesNames} size={26} max={4} />
            ) : null}
            <span className="tabular-nums">
              {night.datePending
                ? `${answered} réponse${answered > 1 ? "s" : ""}`
                : `${yesNames.length} oui${maybeCount > 0 ? ` · ${maybeCount} peut-être` : ""}`}
            </span>
          </span>

          {/* À quoi on joue : les boîtes proposées en miniature. */}
          {gamesCount > 0 ? (
            <span
              className="flex flex-wrap items-center gap-1"
              aria-label={`${gamesCount} jeu${gamesCount > 1 ? "x" : ""} proposé${gamesCount > 1 ? "s" : ""}`}
            >
              <span className="text-xs text-muted-foreground">{gamesCount} jeu{gamesCount === 1 ? "" : "x"} proposé{gamesCount === 1 ? "" : "s"}</span>
              {night.nightGames.map((ng) => (
                <span
                  key={ng.id}
                  className="relative size-7 overflow-hidden rounded-sm bg-muted shadow-xs ring-1 ring-foreground/10"
                  title={ng.game.name}
                >
                  {(ng.game.imageUrl ?? ng.game.thumbnailUrl) ? (
                    <GameImage
                      imageUrl={ng.game.imageUrl}
                      thumbnailUrl={ng.game.thumbnailUrl}
                      sizes="28px"
                    />
                  ) : (
                    <GamePlaceholder
                      name={ng.game.name}
                      size="sm"
                      className="size-full"
                    />
                  )}
                </span>
              ))}
              {moreGames > 0 ? (
                <span className="ml-0.5 text-xs font-semibold tabular-nums">
                  +{moreGames}
                </span>
              ) : null}
            </span>
          ) : (
            <span
              className="text-sm text-muted-foreground"
            >
              Aucun jeu proposé
            </span>
          )}
        </span>
        <span className="mt-auto inline-flex min-h-11 w-fit items-center font-semibold text-primary underline underline-offset-4">
          {isPast ? "Voir le souvenir" : "Ouvrir la soirée"}
        </span>
      </span>
    </Link>
  );
}
