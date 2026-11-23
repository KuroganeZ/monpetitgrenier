// Carte de recommandation : met en avant le meilleur jeu pour la soirée
// (vote + compatibilité min/max joueurs), avec sa boîte : c'est elle qu'on
// va chercher sur l'étagère.

import {
  Award,
  CircleAlert,
  Clock,
  Heart,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import type { Recommendation } from "@/lib/recommendation";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { cn } from "@/lib/utils";

type Props = {
  recommendation: Recommendation;
  /** Images du jeu recommandé (null : boîte dessinée à son initiale). */
  cover?: { imageUrl: string | null; thumbnailUrl: string | null } | null;
};

export function RecommendationCard({ recommendation, cover = null }: Props) {
  if (recommendation.kind === "none") {
    return (
      <Card className="border-dashed py-5">
        <CardHeader className="px-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CircleAlert className="size-4" />
            <CardTitle className="text-sm font-medium uppercase tracking-wide">
              Aucune recommandation
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="px-5 text-sm text-muted-foreground">
          {recommendation.reason}
        </CardContent>
      </Card>
    );
  }

  const { chosen, kind, yesCount, maybeCount } = recommendation;
  const isFit = kind === "fit";
  const duration = formatDuration(chosen.durationMin, chosen.durationMax);
  const ringClass = isFit
    ? "ring-sapin-300 dark:ring-sapin-800"
    : "ring-mustard-300 dark:ring-mustard-800";
  const badgeColorClass = isFit
    ? "bg-sapin-50 text-sapin-700 border-sapin-200 dark:bg-sapin-300/15 dark:text-sapin-300 dark:border-sapin-300/35"
    : "bg-mustard-50 text-mustard-700 border-mustard-200 dark:bg-mustard-300/15 dark:text-mustard-300 dark:border-mustard-300/35";

  return (
    <Card className={cn("py-5 ring-2", ringClass)}>
      <CardHeader className="flex items-center gap-4 px-5">
        <div className="relative aspect-square w-20 shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10 sm:w-24">
          {(cover?.imageUrl ?? cover?.thumbnailUrl) ? (
            <GameImage
              imageUrl={cover.imageUrl}
              thumbnailUrl={cover.thumbnailUrl}
              sizes="96px"
              fit="contain"
            />
          ) : (
            <GamePlaceholder name={chosen.name} className="size-full" />
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            {isFit ? (
              <Award className="size-4 text-sapin-600 dark:text-sapin-400" />
            ) : (
              <TriangleAlert className="size-4 text-mustard-600 dark:text-mustard-400" />
            )}
            <span className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {isFit ? "Recommandé" : "Possible avec les peut-être"}
            </span>
          </div>
          <CardTitle className="text-2xl">{chosen.name}</CardTitle>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="gap-1 font-normal text-vermillon-700 dark:text-vermillon-300"
          >
            <Heart className="size-3 fill-vermillon-500 text-vermillon-500" />
            {chosen.voteCount} vote{chosen.voteCount > 1 ? "s" : ""}
          </Badge>
          <Badge variant="secondary" className="gap-1 font-normal">
            <Users className="size-3" />
            {formatPlayers(chosen.minPlayers, chosen.maxPlayers)}
          </Badge>
          {duration ? (
            <Badge variant="secondary" className="gap-1 font-normal">
              <Clock className="size-3" />
              {duration}
            </Badge>
          ) : null}
          {chosen.complexity != null ? (
            <ComplexityDots value={chosen.complexity} className="ml-auto" />
          ) : null}
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium",
            badgeColorClass,
          )}
        >
          {chosen.compatibilityReason}
        </div>

        <p className="text-xs text-muted-foreground">
          Basé sur {yesCount} oui · {maybeCount} peut-être · {chosen.voteCount}{" "}
          vote{chosen.voteCount > 1 ? "s" : ""} pour ce jeu
        </p>
      </CardContent>
    </Card>
  );
}
