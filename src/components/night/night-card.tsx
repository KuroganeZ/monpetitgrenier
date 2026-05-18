// Carte d'une soirée dans la liste. Affiche titre, date, lieu, et compteurs.

import Link from "next/link";
import { Calendar, MapPin, Users, Gamepad2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { NightSummary } from "@/server/nights";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function countConfirmed(participants: NightSummary["participants"]): number {
  return participants.filter((p) => p.rsvp === "YES").length;
}

type Props = {
  night: NightSummary;
  variant?: "upcoming" | "past";
};

export function NightCard({ night, variant = "upcoming" }: Props) {
  const confirmed = countConfirmed(night.participants);
  const totalGuests = night.participants.length;
  const gamesCount = night._count.nightGames;
  const isPast = variant === "past";

  return (
    <Link
      href={`/nights/${night.id}`}
      className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card
        className={
          "h-full py-5 transition group-hover:ring-2" +
          (isPast
            ? " opacity-90 group-hover:ring-foreground/20"
            : " group-hover:ring-emerald-500")
        }
      >
        <CardHeader className="px-5">
          <div className="flex items-start justify-between gap-3">
            <CardTitle className="text-base">{night.title}</CardTitle>
            <Badge
              variant={isPast ? "outline" : "secondary"}
              className="shrink-0 font-normal"
            >
              {isPast ? "Passée" : "À venir"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 px-5 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="size-3.5 shrink-0" />
            <span className="capitalize">{formatDate(night.date)}</span>
          </div>

          {night.location ? (
            <div className="flex items-center gap-2">
              <MapPin className="size-3.5 shrink-0" />
              <span className="line-clamp-1">{night.location}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" />
              {confirmed}/{totalGuests} confirmé{totalGuests > 1 ? "s" : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <Gamepad2 className="size-3.5" />
              {gamesCount} jeu{gamesCount > 1 ? "x" : ""} proposé
              {gamesCount > 1 ? "s" : ""}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
