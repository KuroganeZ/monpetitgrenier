import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Dices } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { GameFocusControls } from "@/components/library/game-focus-controls";
import type { FocusState } from "@/lib/game-focus";
import { formatDuration, formatPlayersLong } from "@/lib/format-game";
import type { GameWithNote } from "@/server/games";

type Item = { game: GameWithNote; focus: FocusState; guideHref?: string; href: string };

/** Sur téléphone, pas de deuxième rangée de boîtes avant le catalogue. */
export function LibraryExploreSummary({ count }: { count: number }) {
  return (
    <section aria-label="À explorer bientôt" className="min-w-0 lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <Link href="/?rayon=bientot" className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border bg-card px-2 py-1 font-semibold hover:bg-muted md:gap-2 md:px-3 md:py-1.5">
          <span className="min-w-0 text-sm wrap-anywhere">À explorer bientôt</span>
          <span className="flex shrink-0 items-center gap-1 text-sm tabular-nums text-muted-foreground">{count}<ArrowRight className="size-4" aria-hidden /></span>
        </Link>
        <Link href="/oublies" className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-lg border px-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:underline md:shrink-0 md:rounded-none md:border-0 md:px-1">
          <Clock className="size-4" aria-hidden />Jeux oubliés
        </Link>
      </div>
    </section>
  );
}

/** Panneau de contexte, indépendant des résultats. Les cartes sont les
 * vraies boîtes et les commandes la même mutation métier que la grille. */
export function LibraryExplorePanel({ items, count }: { items: Item[]; count: number }) {
  return (
    <section aria-label="À explorer bientôt" className="min-w-0 rounded-lg border border-border bg-ticket p-3.5 text-foreground">
      <div className="flex items-start justify-between gap-2 border-b border-dashed border-field pb-2">
        <h2 className="font-heading text-2xl leading-tight">À explorer bientôt</h2>
        <Link href="/?rayon=bientot" aria-label={`${count} jeux à explorer bientôt`} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-field bg-card px-2 text-sm font-bold tabular-nums hover:bg-muted">{count}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Les jeux auxquels accorder du temps.</p>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {items.map(({ game, focus, guideHref, href }) => (
            <li key={game.id} data-library-explore-game={game.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-lg border bg-card px-2 py-1.5">
              <Link href={href} className="flex min-h-11 min-w-0 items-center gap-2 rounded-sm">
                <span className="relative aspect-[10/7] w-12 shrink-0 overflow-hidden rounded-sm bg-paper-tint">
                  {game.imageUrl || game.thumbnailUrl ? <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} fit="contain" sizes="48px" />
                    : <GamePlaceholder name={game.name} size="sm" className="size-full" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1 text-xs font-semibold text-primary">
                    {focus.play && <Dices className="size-3" aria-hidden />}{focus.learn && <BookOpen className="size-3" aria-hidden />}
                    {focus.play && focus.learn ? "Jouer + apprendre" : focus.play ? "Jouer" : "Apprendre"}
                  </span>
                  <strong className="block line-clamp-2 text-sm leading-tight wrap-anywhere">{game.name}</strong>
                  <span className="block text-xs text-muted-foreground wrap-anywhere">{[formatPlayersLong(game.minPlayers, game.maxPlayers), formatDuration(game.durationMin, game.durationMax)].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
              <div className="flex min-w-0 justify-end">
                <GameFocusControls gameId={game.id} gameName={game.name} focus={focus} guideHref={guideHref} compact />
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 rounded-lg border border-dashed border-field bg-card px-3 py-3 text-sm text-muted-foreground">Aucun jeu dans cette sélection. Ajoute-en depuis les cartes du catalogue.</p>}
      <Link href="/?rayon=bientot" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">Voir la sélection<ArrowRight className="size-4" aria-hidden /></Link>
      <p className="text-xs text-muted-foreground">Jouer et apprendre sont cumulables.</p>
      <div className="mt-3 grid gap-1 border-t border-dashed border-field pt-2">
        <Link href="/oublies" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-card"><Clock className="size-4" aria-hidden />Jeux oubliés</Link>
        <Link href="/jouer#table" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-card"><Dices className="size-4" aria-hidden />Ce soir, on joue quoi ?</Link>
      </div>
    </section>
  );
}
