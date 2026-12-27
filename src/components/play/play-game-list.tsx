// « Toute la collection » de l'écran « Une partie » : chercher, puis
// toucher le jeu.
//
// La recherche filtre pendant la frappe. Avant, c'était un formulaire GET
// avec un bouton « Filtrer » : un aller-retour serveur par lettre corrigée,
// pour filtrer une liste que la page avait déjà tout entière. Ici la page
// passe la liste (déjà préparée côté serveur : repères, badges, record) et
// ce composant n'en montre que ce qui correspond.
//
// Le formulaire reste un vrai GET : sans JavaScript, Entrée recharge la
// page avec ?q=, et le rendu serveur part déjà de cette valeur.
//
// Chaque ligne a deux chemins : la ligne entière mène au mode choisi en
// haut de l'écran, le petit bouton au bout mène à l'autre mode.

"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, ClipboardCheck, Search, Timer, Trophy } from "lucide-react";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import {
  matchesQuery,
  otherMode,
  playHref,
  type BestScore,
  type PlayMode,
} from "@/lib/play-picker";

/** Un jeu de la liste, prêt à afficher (préparé par la page). */
export type PickGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** « 2–4 joueurs ». */
  players: string;
  /** « 30–60 min », ou null si la durée n'est pas renseignée. */
  duration: string | null;
  /** Le guide des règles a une feuille de score. */
  hasGuide: boolean;
  record: BestScore | null;
};

type Props = {
  games: PickGame[];
  recent: Pick<PickGame, "id" | "name" | "imageUrl" | "thumbnailUrl">[];
  mode: PlayMode;
  initialQuery: string;
};

export function PlayGameList({ games, recent, mode, initialQuery }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const shown = games.filter((g) => matchesQuery(g.name, query));

  return (
    <div className="flex flex-col gap-3">
      <form
        method="GET"
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="relative"
      >
        <input type="hidden" name="mode" value={mode} />
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher un jeu"
          aria-label="Chercher un jeu"
          autoComplete="off"
          className="h-11 pl-9 md:h-11"
        />
      </form>

      {/* Le nombre de résultats, annoncé aux lecteurs d'écran. */}
      <p className="sr-only" aria-live="polite">
        {query.trim()
          ? `${shown.length} jeu${shown.length > 1 ? "x" : ""} trouvé${shown.length > 1 ? "s" : ""}`
          : ""}
      </p>

      {!query.trim() && recent.length > 0 ? (
        <section aria-labelledby="recents" className="space-y-3">
          <h2 id="recents" className="font-heading text-xl font-bold">
            Joués récemment
          </h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {recent.map((g) => (
              <li key={g.id}>
                <Link
                  href={playHref(mode, g.id)}
                  className="group block h-full rounded-xl outline-offset-4"
                >
                  <span className="flex h-full flex-col gap-1.5 rounded-xl border bg-card p-1.5 pb-2 group-hover:bg-accent/50">
                    <span className="relative block aspect-square overflow-hidden rounded-lg bg-paper-tint">
                      {g.thumbnailUrl ?? g.imageUrl ? (
                        <GameImage
                          imageUrl={g.imageUrl}
                          thumbnailUrl={g.thumbnailUrl}
                          sizes="(min-width: 640px) 120px, 33vw"
                        />
                      ) : (
                        <GamePlaceholder name={g.name} size="sm" className="size-full" />
                      )}
                    </span>
                    <span className="line-clamp-2 px-0.5 text-xs leading-tight font-semibold">
                      {g.name}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}


      {shown.length === 0 ? (
        // Pas de bouton : le geste utile est de corriger le texte, juste au-dessus.
        <EmptyState
          icon={Search}
          mascot="chercher"
          title="Aucun jeu à ce nom"
          description="Essaie avec moins de lettres."
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {shown.map((game) => (
            <GameRow key={game.id} game={game} mode={mode} />
          ))}
        </ul>
      )}
    </div>
  );
}

function GameRow({ game, mode }: { game: PickGame; mode: PlayMode }) {
  const other = otherMode(mode);
  const facts = [game.players, game.duration].filter(Boolean).join(" · ");

  return (
    <li className="flex min-w-0 items-center gap-1 px-2 py-1">
      <Link
        href={playHref(mode, game.id)}
        className="flex min-h-18 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-2 hover:bg-accent/50 sm:gap-3 sm:px-2"
      >
        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-paper-tint sm:size-14">
          {game.thumbnailUrl ?? game.imageUrl ? (
            <GameImage
              imageUrl={game.imageUrl}
              thumbnailUrl={game.thumbnailUrl}
              sizes="(min-width: 640px) 56px, 44px"
            />
          ) : (
            <GamePlaceholder name={game.name} size="sm" className="size-full" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-tight wrap-anywhere">{game.name}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{facts}</span>
          {game.hasGuide || game.record ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {game.hasGuide ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-success px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-success">
                  <BookOpen className="size-3" aria-hidden />
                  Guide
                </span>
              ) : null}
              {game.record ? (
                <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-ticket px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-foreground">
                  <Trophy className="size-3 shrink-0" aria-hidden />
                  <span className="sr-only">Record :</span>
                  <span className="truncate">
                    {game.record.score} · {game.record.playerName}
                  </span>
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        <span aria-hidden="true" className="hidden shrink-0 items-center gap-1 rounded-lg border border-field px-3 py-2 text-sm font-bold text-foreground sm:inline-flex">
          Choisir
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground sm:hidden" aria-hidden />
      </Link>
      <Link
        href={playHref(other, game.id)}
        title={other === "direct" ? "Compter en direct" : "Saisir une partie terminée"}
        aria-label={
          other === "direct"
            ? `Compter les points en direct pour ${game.name}`
            : `Saisir une partie déjà finie de ${game.name}`
        }
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-field text-muted-foreground hover:bg-accent/50 hover:text-foreground"
      >
        {other === "direct" ? (
          <Timer className="size-5" aria-hidden />
        ) : (
          <ClipboardCheck className="size-5" aria-hidden />
        )}
      </Link>
    </li>
  );
}
