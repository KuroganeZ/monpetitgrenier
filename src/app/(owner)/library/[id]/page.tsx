// Fiche détaillée d'un jeu.

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Baby,
  Bookmark,
  Clock,
  Edit,
  Factory,
  History,
  PenLine,
  Star,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { DeleteGameDialog } from "@/components/game/delete-game-dialog";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";
import { typeColorClasses } from "@/lib/type-colors";
import { getGameById } from "@/server/games";
import { getGamePlayCount } from "@/server/history";
import { deleteGameAction } from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

function StatRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-medium">{value}</span>
    </div>
  );
}

export default async function GameDetailPage({ params }: Props) {
  const { id } = await params;
  // Parallélisé : les deux prennent l'id de l'URL, indépendantes.
  const [game, playCount] = await Promise.all([
    getGameById(id),
    getGamePlayCount(id),
  ]);
  if (!game) notFound();

  const duration = formatDuration(game.durationMin, game.durationMax);
  const note = game.personalNote;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href="/library"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la bibliothèque
      </Link>

      <div className="flex flex-wrap items-start gap-4">
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            loading="lazy"
            className="size-28 shrink-0 rounded-xl object-cover ring-1 ring-foreground/10"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              {game.name}
            </h1>
            {game.wishlist ? (
              <Badge
                variant="secondary"
                className="gap-1 bg-violet-50 font-normal text-violet-700 dark:bg-violet-950 dark:text-violet-300"
              >
                <Bookmark className="size-3" />
                Wishlist
              </Badge>
            ) : null}
            {game.types.map((t) => (
              <Badge
                key={t.id}
                variant="secondary"
                className={`font-normal ${typeColorClasses(t.name)}`}
              >
                {t.name}
              </Badge>
            ))}
            <Badge variant="outline" className="font-normal">
              {game.source === "BGG" ? "BGG" : "Manuel"}
            </Badge>
          </div>
          {game.publisher || game.designer ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {game.designer ? <>par {game.designer}</> : null}
              {game.designer && game.publisher ? " · " : null}
              {game.publisher ? <>{game.publisher}</> : null}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/library/${game.id}/edit`}
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            <Edit />
            Éditer
          </Link>
          <DeleteGameDialog
            gameId={game.id}
            gameName={game.name}
            action={deleteGameAction}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="py-5 lg:col-span-2">
          <CardHeader className="px-5">
            <CardTitle className="text-base">À propos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-5 text-sm">
            {game.description ? (
              <p className="leading-relaxed text-foreground">
                {game.description}
              </p>
            ) : (
              <p className="italic text-muted-foreground">
                Aucune description pour ce jeu.
              </p>
            )}

            <div className="space-y-2 border-t pt-4">
              <StatRow
                icon={Users}
                label="Joueurs"
                value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
              />
              {duration ? (
                <StatRow icon={Clock} label="Durée" value={duration} />
              ) : null}
              {game.complexity != null ? (
                <StatRow
                  icon={PenLine}
                  label="Complexité"
                  value={
                    <span className="inline-flex items-center gap-2">
                      <ComplexityDots value={game.complexity} />
                      <span className="text-xs text-muted-foreground">
                        {game.complexity.toFixed(1)} / 5
                      </span>
                    </span>
                  }
                />
              ) : null}
              {game.minAge != null ? (
                <StatRow
                  icon={Baby}
                  label="Âge"
                  value={`${game.minAge}+`}
                />
              ) : null}
              {game.publisher ? (
                <StatRow
                  icon={Factory}
                  label="Éditeur"
                  value={game.publisher}
                />
              ) : null}
              {playCount > 0 ? (
                <StatRow
                  icon={History}
                  label="Parties jouées"
                  value={`${playCount} fois`}
                />
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Mes notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-5">
            {note?.rating ? (
              <div
                className="inline-flex items-center gap-1 text-amber-600"
                aria-label={`Note perso ${note.rating} sur 5`}
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={
                      "size-5 " +
                      (i < note.rating!
                        ? "fill-amber-500 text-amber-500"
                        : "text-muted-foreground/30")
                    }
                  />
                ))}
                <span className="ml-1 text-sm font-medium text-foreground">
                  {note.rating}/5
                </span>
              </div>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                Pas encore de note.
              </p>
            )}

            {note?.comment ? (
              <p className="text-sm leading-relaxed">{note.comment}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
