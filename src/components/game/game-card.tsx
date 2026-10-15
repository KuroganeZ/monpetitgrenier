// Carte d'un jeu dans la bibliothèque. Cliquer ouvre un Dialog avec
// le récap complet. Un bouton "Éditer" dans le Dialog navigue vers
// la page d'édition.

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Baby,
  BookOpen,
  Bookmark,
  Clock,
  Dices,
  Edit,
  ExternalLink,
  Eye,
  PenLine,
  Puzzle,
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
import { MarkdownContent } from "@/components/shared/markdown-content";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { StatCard } from "@/components/game/stat-card";
import { TagBadge } from "@/components/game/tag-badge";
import { TagList } from "@/components/game/tag-list";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
  /** Jamais marqué joué en soirée — affiche un badge « Jamais sorti ». */
  neverPlayed?: boolean;
};

export function GameCard({ game, neverPlayed = false }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const duration = formatDuration(game.durationMin, game.durationMax);
  const rating = game.personalNote?.rating;
  const note = game.personalNote;
  // URL canonique de la fiche : dépend du statut wishlist. /library et
  // /wishlist se redirigent l'une l'autre si on se trompe, mais autant
  // viser juste pour éviter une redirection inutile.
  const detailHref = game.wishlist
    ? `/wishlist/${game.id}`
    : `/library/${game.id}`;
  const editHref = `/library/${game.id}/edit`;

  return (
    <>
      {/* div role=button (pas <button>) : la card contient désormais des
          éléments interactifs imbriqués (dépliant extensions, liens) —
          interdits dans un vrai <button>. Même pattern que
          proposed-game-card. */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="group block w-full cursor-pointer rounded-xl text-left [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          ) : (
            <GamePlaceholder name={game.name} className="h-32 w-full" />
          )}
          <CardHeader className="px-5 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                {/* line-clamp-2 sur le CardTitle directement = jusqu'à 2
                    lignes max puis ellipsis. Plus robuste que truncate
                    sur 1 ligne (text-overflow:ellipsis dans un flex item
                    se comporte mal selon le navigateur) et plus lisible
                    pour les titres d'extensions du genre "Andromeda's
                    Edge : Embrasement". L'icône Puzzle est mise inline
                    dans le flow du texte (mr-1 inline-block) pour suivre
                    naturellement le wrap. */}
                <CardTitle className="line-clamp-2 text-base">
                  {game.parentGame ? (
                    <Puzzle
                      className="mr-1 inline-block size-3.5 -translate-y-px text-muted-foreground"
                      aria-label={`Extension de ${game.parentGame.name}`}
                    />
                  ) : null}
                  {game.name}
                </CardTitle>
                {game.parentGame ? (
                  <p className="truncate text-xs text-muted-foreground">
                    Extension de {game.parentGame.name}
                  </p>
                ) : null}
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
                  {neverPlayed ? (
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-sky-50 font-normal text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                    >
                      Jamais sorti
                    </Badge>
                  ) : null}
                  <TagList tags={game.types} max={4} size="sm" />
                </div>
              </div>
              {rating ? (
                <span
                  className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-mustard-600"
                  aria-label={`Note perso ${rating} sur 5`}
                >
                  <Star className="size-3.5 fill-mustard-500 text-mustard-500" />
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

          {/* Footer CTAs : 2 boutons Voir/Éditer directement accessibles
              sans avoir à ouvrir le Dialog. Le wrapper extérieur est un
              <button> donc on ne peut pas imbriquer des <Link> (HTML
              invalide) — on utilise router.push + stopPropagation pour
              ne pas déclencher l'ouverture du Dialog en même temps. */}
          {/* Dépliant extensions : les extensions ne sont plus des cards
              top-level dans la grille (rangées sous leur jeu de base). Clic
              sur summary/liens = stopPropagation pour ne pas ouvrir le
              Dialog. */}
          {game.extensions.length > 0 ? (
            <details
              className="mx-5 mt-1 rounded-lg border bg-muted/30"
              onClick={(e) => e.stopPropagation()}
            >
              <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                <Puzzle className="mr-1 inline-block size-3 -translate-y-px" />
                {game.extensions.length} extension
                {game.extensions.length > 1 ? "s" : ""}
              </summary>
              <ul className="space-y-1 border-t px-3 py-2">
                {game.extensions.map((ext) => (
                  <li key={ext.id}>
                    <Link
                      href={
                        ext.wishlist
                          ? `/wishlist/${ext.id}`
                          : `/library/${ext.id}`
                      }
                      className="inline-flex items-center gap-1.5 text-xs underline-offset-2 hover:underline"
                    >
                      {ext.name}
                      {ext.wishlist ? (
                        <span className="rounded-full bg-violet-100 px-1.5 text-[10px] text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                          wishlist
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          <div className="flex gap-2 px-5 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                router.push(detailHref);
              }}
              className="flex-1"
            >
              <Eye />
              Voir la fiche
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                router.push(editHref);
              }}
              className="flex-1"
            >
              <Edit />
              Éditer
            </Button>
          </div>
        </Card>
      </div>

      {/* Dialog de récap au clic — preview riche, cohérent avec la fiche
          détaillée (mêmes stat cards, mêmes badges, même placeholder). */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] gap-4 overflow-y-auto sm:max-w-xl">
          {/* Image (ou placeholder gradient) en hero.
              Pattern "image + background flou de la même image" :
                - object-contain pour ne pas rogner les côtés (visuel
                  type "Spotify cover")
                - une copie floutée + scale derrière remplit le cadre
                  sans bandes neutres moches
              Sécurité : la copie floutée est aria-hidden (décorative). */}
          {game.imageUrl ? (
            <div className="-mx-6 -mt-6 mb-1 relative h-56 w-[calc(100%+3rem)] overflow-hidden rounded-t-xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.imageUrl}
                alt=""
                aria-hidden
                loading="lazy"
                className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-xl"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.imageUrl}
                alt=""
                loading="lazy"
                className="relative size-full object-contain"
              />
            </div>
          ) : (
            <div className="-mx-6 -mt-6 mb-1 flex h-56 w-[calc(100%+3rem)] items-center justify-center rounded-t-xl bg-gradient-to-br from-mustard-50 to-mustard-100 text-mustard-700 dark:from-mustard-950 dark:to-mustard-900 dark:text-mustard-300">
              <Dices className="size-16 opacity-60" />
            </div>
          )}

          <DialogHeader className="space-y-2">
            <DialogTitle className="text-2xl leading-tight">
              {game.name}
            </DialogTitle>
            {game.parentGame ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Puzzle className="size-3.5" />
                Extension de{" "}
                <Link
                  href={
                    game.parentGame.wishlist
                      ? `/wishlist/${game.parentGame.id}`
                      : `/library/${game.parentGame.id}`
                  }
                  className="font-medium text-foreground underline underline-offset-2 hover:text-mustard-700 dark:hover:text-mustard-400"
                >
                  {game.parentGame.name}
                </Link>
              </p>
            ) : null}
            {game.publisher || game.designer ? (
              <p className="text-sm text-muted-foreground">
                {game.designer ? <>par {game.designer}</> : null}
                {game.designer && game.publisher ? " · " : null}
                {game.publisher ? <>{game.publisher}</> : null}
              </p>
            ) : null}
          </DialogHeader>

          {/* Badges : statut, tags, source */}
          {game.wishlist ||
          game.types.length > 0 ||
          game.source === "BGG" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {game.wishlist ? (
                <Badge
                  variant="secondary"
                  className="gap-1 bg-violet-100 font-normal text-violet-800 dark:bg-violet-950 dark:text-violet-200"
                >
                  <Bookmark className="size-3" />
                  Wishlist
                </Badge>
              ) : null}
              {game.types.map((t) => (
                <TagBadge key={t.id} tag={t} size="sm" />
              ))}
              {game.source === "BGG" && game.bggId ? (
                <a
                  href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-2.5 py-0.5 text-xs font-normal text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  BGG
                  <ExternalLink className="size-3" />
                </a>
              ) : null}
            </div>
          ) : null}

          {/* Stats cards : grille 2×2 dans un Dialog (étroit) */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={Users}
              label="Joueurs"
              value={formatPlayers(game.minPlayers, game.maxPlayers)}
              accent="bg-mustard-100 text-mustard-700 dark:bg-mustard-950 dark:text-mustard-300"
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

          {/* Règles (markdown) — affichées seulement si renseignées.
              Le Dialog est déjà scrollable (max-h-[85vh] overflow-y-auto),
              donc pas besoin de troncature même si les règles sont longues. */}
          {game.rules ? (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <BookOpen className="size-3.5" />
                Règles
              </p>
              <MarkdownContent value={game.rules} />
            </div>
          ) : null}

          {/* Note perso */}
          {note?.rating || note?.comment ? (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Mes notes
              </p>
              {note.rating ? (
                <div
                  className="inline-flex items-center gap-1 text-mustard-600"
                  aria-label={`Note perso ${note.rating} sur 5`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={
                        "size-4 " +
                        (i < note.rating!
                          ? "fill-mustard-500 text-mustard-500"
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
