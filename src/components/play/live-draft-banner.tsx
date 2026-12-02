// « Reprendre ta partie de … » : la partie en direct laissée en plan.
//
// Le compteur de points garde la partie en cours dans le navigateur, une
// entrée par jeu (cf. live-play-form.tsx). Sans cette bannière, il fallait
// se souvenir du jeu, le retrouver dans la liste, puis toucher
// « Reprendre » : trois gestes pour revenir à une partie qu'on n'a pas
// quittée. Ici, elle est en tête de l'écran, un toucher suffit.
//
// Le stockage n'existe que dans le navigateur : rien n'est rendu côté
// serveur ni au premier rendu (useSyncExternalStore, instantané serveur
// nul), puis la bannière apparaît si un brouillon est là. Chaque accès au
// stockage est protégé : navigation privée stricte = pas de bannière.
//
// Le brouillon ne contient pas le nom du jeu : la page passe la table
// id → nom (et couverture) de la collection, qui sert aussi à écarter le
// brouillon d'un jeu supprimé depuis.

"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight, Timer } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { draftGameId, findLiveDrafts, liveDraftDetails } from "@/lib/live-drafts";

export type DraftGame = {
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
};

type Props = {
  /** Les jeux de la collection, par id. */
  games: Record<string, DraftGame>;
};

/** Au-delà, la bannière deviendrait une liste : les plus récentes seulement. */
const MAX_SHOWN = 2;

/**
 * Les brouillons du stockage, sérialisés en une chaîne : un instantané
 * stable (même contenu = même chaîne), comme l'exige useSyncExternalStore.
 */
function readDraftsSnapshot(): string {
  try {
    const storage = window.localStorage;
    const entries: [string, string | null][] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && draftGameId(key)) entries.push([key, storage.getItem(key)]);
    }
    return JSON.stringify(entries);
  } catch {
    return "[]";
  }
}

/** Seul l'événement `storage` (un autre onglet) : ici, personne n'écrit. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function LiveDraftBanner({ games }: Props) {
  const snapshot = useSyncExternalStore(subscribe, readDraftsSnapshot, () => null);
  // L'heure du premier rendu suffit : « il y a 42 min » n'a pas à défiler.
  const [now] = useState(() => Date.now());

  const drafts = useMemo(() => {
    if (!snapshot) return [];
    const entries = JSON.parse(snapshot) as [string, string | null][];
    return findLiveDrafts(entries, new Set(Object.keys(games))).slice(0, MAX_SHOWN);
  }, [snapshot, games]);

  if (drafts.length === 0) return null;

  return (
    <ul className="flex flex-col gap-2">
      {drafts.map((draft) => {
        const game = games[draft.gameId];
        return (
          <li key={draft.gameId}>
            <Link
              href={`/parties/en-cours?jeu=${draft.gameId}`}
              className="flex min-h-16 items-center gap-3 rounded-2xl bg-ink p-2 pr-3 text-ink-foreground shadow-[0_4px_0_var(--paper-shadow)] transition-[translate,box-shadow] duration-150 active:translate-y-1 active:shadow-none motion-reduce:transform-none"
            >
              <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-paper-tint">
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
                <span className="flex items-center gap-1 text-xs font-bold tracking-wider text-mustard-300 uppercase">
                  <Timer className="size-3.5" aria-hidden />
                  Partie en cours
                </span>
                <span className="block font-heading text-lg leading-tight font-bold text-balance">
                  Reprendre ta partie de {game.name}
                </span>
                <span className="block text-xs opacity-90">
                  {liveDraftDetails(draft, now)}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
