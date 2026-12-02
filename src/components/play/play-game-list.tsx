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
import { BookOpen, ClipboardCheck, Search, Timer, Trophy } from "lucide-react";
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
  mode: PlayMode;
  initialQuery: string;
};

export function PlayGameList({ games, mode, initialQuery }: Props) {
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

      {shown.length === 0 ? (
        // Pas de bouton : le geste utile est de corriger le texte, juste au-dessus.
        <EmptyState
          icon={Search}
          mascot="loupe"
          title="Aucun jeu à ce nom"
          description="Essaie avec moins de lettres."
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl bg-card shadow-paper">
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
    <li className="flex items-center gap-1 pr-2">
      <Link
        href={playHref(mode, game.id)}
        className="flex min-h-18 min-w-0 flex-1 items-center gap-3 p-2.5 transition active:bg-muted/60"
      >
        <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-paper-tint">
          {game.thumbnailUrl ?? game.imageUrl ? (
            <GameImage
              imageUrl={game.imageUrl}
              thumbnailUrl={game.thumbnailUrl}
              sizes="56px"
            />
          ) : (
            <GamePlaceholder name={game.name} size="sm" className="size-full" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{game.name}</span>
          <span className="block text-xs text-muted-foreground">{facts}</span>
          {game.hasGuide || game.record ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {game.hasGuide ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-sapin-100 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-100">
                  <BookOpen className="size-3" aria-hidden />
                  Guide
                </span>
              ) : null}
              {game.record ? (
                <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-mustard-100 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-100">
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
      </Link>
      <Link
        href={playHref(other, game.id)}
        aria-label={
          other === "direct"
            ? `Compter les points en direct pour ${game.name}`
            : `Saisir une partie déjà finie de ${game.name}`
        }
        className="flex size-11 shrink-0 items-center justify-center rounded-xl border text-muted-foreground transition active:bg-muted"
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
