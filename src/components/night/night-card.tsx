// Une soirée dans la liste, en billet : le talon de date à gauche, séparé
// par un pointillé, et à droite ce qu'il faut savoir d'un coup d'œil —
// qui vient (les personnages de ceux qui ont dit oui) et à quoi on joue
// (les boîtes proposées en miniature).
//
// La prochaine soirée porte la signature « Affiche » du billet de
// l'accueil (aplat moutarde, contour d'encre, ombre décalée) : c'est
// celle qu'on vient ouvrir. Les autres sont des billets de papier, et
// les soirées passées s'effacent un peu, comme des souvenirs.

import Link from "next/link";
import { MapPin } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatarStack } from "@/components/player/player-avatar";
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

  return (
    <Link
      href={`/nights/${night.id}`}
      className={cn(
        "group flex min-w-0 overflow-hidden rounded-2xl motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 [-webkit-touch-callout:none]",
        isNext
          ? "bg-[#302b44] text-[#fff7e6] shadow-md md:col-span-2"
          : "border bg-card shadow-paper hover:shadow-lift motion-safe:active:scale-[0.99]",
        isPast && "bg-card/70 text-muted-foreground shadow-none",
      )}
    >
      {/* Talon : la date se lit avant le titre. */}
      <span
        className={cn(
          "flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed px-2 py-3 text-center leading-none",
          isNext ? "border-white/30 text-[#ffcd83]" : "border-border",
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

      <span className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-3">
        <span className="min-w-0">
          <span
            className={cn(
              "block font-serif text-xl font-bold leading-tight [overflow-wrap:anywhere]",
              !isPast && !isNext && "text-foreground",
            )}
          >
            {night.title}
          </span>
          {isNext && <span className="mt-1 block text-sm text-[#ffcd83]">
            {night.datePending ? "Consulter le sondage" : night.chosenProposalId ? "Jeu retenu" :
              gamesCount ? "Préparer la table" : "Proposer un premier jeu"} →
          </span>}
          {night.location ? (
            <span
              className={cn(
                "mt-0.5 flex items-center gap-1 truncate text-sm",
                isNext ? "text-[#f6e8d4]" : "text-muted-foreground",
              )}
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
              className={cn(
                "text-sm",
                isNext ? "text-[#f6e8d4]" : "text-muted-foreground",
              )}
            >
              Aucun jeu proposé
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
