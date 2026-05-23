// Carte d'un jeu dans la bibliothèque. Cliquer ouvre un Dialog avec
// le récap complet. Un bouton "Éditer" dans le Dialog navigue vers
// la page d'édition.

"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Baby,
  Bookmark,
  Clock,
  Edit,
  Factory,
  PenLine,
  Star,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ComplexityDots } from "@/components/game/complexity-dots";
import {
  formatDuration,
  formatPlayers,
  formatPlayersLong,
} from "@/lib/format-game";
import { typeColorClasses } from "@/lib/type-colors";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
};

export function GameCard({ game }: Props) {
  const [open, setOpen] = useState(false);

  const duration = formatDuration(game.durationMin, game.durationMax);
  const rating = game.personalNote?.rating;
  const note = game.personalNote;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group block w-full rounded-xl text-left [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="h-full overflow-hidden pb-5 pt-0 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:scale-[1.02] group-hover:shadow-lg group-hover:ring-2 group-hover:ring-foreground/30 group-active:scale-[0.99] group-active:ring-2 group-active:ring-foreground/30">
          {game.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={game.imageUrl}
              alt=""
              loading="lazy"
              className="h-32 w-full object-cover"
            />
          ) : null}
          <CardHeader className="px-5 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base">{game.name}</CardTitle>
                <div className="flex flex-wrap items-center gap-1.5">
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
                </div>
              </div>
              {rating ? (
                <span
                  className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-amber-600"
                  aria-label={`Note perso ${rating} sur 5`}
                >
                  <Star className="size-3.5 fill-amber-500 text-amber-500" />
                  {rating}
                </span>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="flex flex-wrap items-center gap-2 px-5">
            <Badge variant="secondary" className="gap-1 font-normal">
              <Users className="size-3" />
              {formatPlayers(game.minPlayers, game.maxPlayers)}
            </Badge>
            {duration ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Clock className="size-3" />
                {duration}
              </Badge>
            ) : null}
            {game.complexity != null ? (
              <ComplexityDots value={game.complexity} className="ml-auto" />
            ) : null}
          </CardContent>
        </Card>
      </button>

      {/* Dialog de récap au clic */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          {game.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={game.imageUrl}
              alt=""
              loading="lazy"
              className="-mx-4 -mt-4 mb-2 h-52 w-[calc(100%+2rem)] rounded-t-xl object-cover"
            />
          ) : null}

          <DialogHeader>
            <DialogTitle className="text-xl">{game.name}</DialogTitle>
          </DialogHeader>

          {/* Tags + wishlist */}
          {game.wishlist || game.types.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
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
            </div>
          ) : null}

          {/* Auteur / éditeur */}
          {game.publisher || game.designer ? (
            <p className="text-xs text-muted-foreground">
              {game.designer ? <>par {game.designer}</> : null}
              {game.designer && game.publisher ? " · " : null}
              {game.publisher ? (
                <span className="inline-flex items-center gap-1">
                  <Factory className="size-3" />
                  {game.publisher}
                </span>
              ) : null}
            </p>
          ) : null}

          {/* Stats */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1 font-normal">
              <Users className="size-3" />
              {formatPlayersLong(game.minPlayers, game.maxPlayers)}
            </Badge>
            {duration ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Clock className="size-3" />
                {duration}
              </Badge>
            ) : null}
            {game.minAge != null ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Baby className="size-3" />
                {game.minAge}+
              </Badge>
            ) : null}
            {game.complexity != null ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <PenLine className="size-3" />
                <ComplexityDots value={game.complexity} />
              </Badge>
            ) : null}
          </div>

          {/* Description */}
          {game.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
              {game.description}
            </p>
          ) : (
            <p className="text-sm italic text-muted-foreground">
              Aucune description.
            </p>
          )}

          {/* Note perso */}
          {note?.rating || note?.comment ? (
            <div className="space-y-2 rounded-lg bg-muted/30 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Mes notes
              </p>
              {note.rating ? (
                <div
                  className="inline-flex items-center gap-1 text-amber-600"
                  aria-label={`Note perso ${note.rating} sur 5`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={
                        "size-4 " +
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
              ) : null}
              {note.comment ? (
                <p className="text-sm leading-relaxed">{note.comment}</p>
              ) : null}
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Fermer
            </Button>
            <Link
              href={`/library/${game.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Edit />
              Éditer
            </Link>
            {/* L'URL canonique de la fiche dépend du statut wishlist. Si on
                se trompe (ex: jeu déplacé dans un autre onglet), la page
                fait un cross-redirect automatique. */}
            <Link
              href={
                game.wishlist
                  ? `/wishlist/${game.id}`
                  : `/library/${game.id}`
              }
              className={buttonVariants({ size: "sm" })}
            >
              Voir la fiche
              <ArrowRight />
            </Link>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
