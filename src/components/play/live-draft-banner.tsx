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
import { ChevronRight, ClipboardCheck, Dices, Play, Timer } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { draftGameId, findLiveDrafts, liveDraftDetails, type LiveDraftInfo } from "@/lib/live-drafts";
import { cn } from "@/lib/utils";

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

function useLatestDrafts(games: Record<string, DraftGame>) {
  const snapshot = useSyncExternalStore(subscribe, readDraftsSnapshot, () => null);

  return useMemo(() => {
    if (!snapshot) return [];
    const entries = JSON.parse(snapshot) as [string, string | null][];
    return findLiveDrafts(entries, new Set(Object.keys(games))).slice(0, MAX_SHOWN);
  }, [snapshot, games]);
}

function DraftList({ drafts, games, compact = false }: Props & { drafts: LiveDraftInfo[]; compact?: boolean }) {
  // L'heure du premier rendu suffit : « il y a 42 min » n'a pas à défiler.
  const [now] = useState(() => Date.now());

  if (drafts.length === 0) return null;
  return (
    <section aria-label="Parties à reprendre" data-play-resume>
      <ul className="space-y-3">
        {drafts.map((draft) => {
          const game = games[draft.gameId];
          if (compact) return (
            <li key={draft.gameId}>
              <Link href={`/parties/en-cours?jeu=${draft.gameId}&reprendre=1`}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-success bg-card p-3 hover:bg-accent/30">
                <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-paper-tint">
                  {game.thumbnailUrl ?? game.imageUrl ? (
                    <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="44px" />
                  ) : <GamePlaceholder name={game.name} size="sm" className="size-full" />}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block leading-tight wrap-anywhere">Reprendre ta partie de {game.name}</strong>
                  <span className="mt-1 block text-xs text-muted-foreground">{liveDraftDetails(draft, now)} · sur cet appareil</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-success" aria-hidden />
              </Link>
            </li>
          );
          return (
            <li key={draft.gameId}>
              <Link
                href={`/parties/en-cours?jeu=${draft.gameId}&reprendre=1`}
                className="group relative block min-w-0 overflow-hidden rounded-xl border border-success bg-card p-4 hover:bg-accent/30 sm:p-5"
              >
                <span className="absolute inset-y-0 left-0 w-1 bg-success" aria-hidden />
                <span className="flex items-center gap-2 text-xs font-bold tracking-wider text-success uppercase">
                  <Timer className="size-4 shrink-0" aria-hidden /> Partie en cours
                </span>
                <span className="mt-3 flex min-w-0 items-center gap-3">
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-paper-tint sm:size-18">
                    {game.thumbnailUrl ?? game.imageUrl ? (
                      <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="72px" />
                    ) : (
                      <GamePlaceholder name={game.name} size="sm" className="size-full" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block font-heading text-xl leading-tight wrap-anywhere">{game.name}</strong>
                    <span className="mt-1 block text-sm text-muted-foreground">{liveDraftDetails(draft, now)}</span>
                  </span>
                </span>
                <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground group-hover:opacity-90">
                  <Play className="size-4 shrink-0" aria-hidden /> Reprendre ta partie<span className="sr-only"> de {game.name}</span> <ChevronRight className="size-4 shrink-0" aria-hidden />
                </span>
                <span className="mt-2 block text-xs text-muted-foreground">Brouillon enregistré sur cet appareil.</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function LiveDraftBanner({ games }: Props) {
  const drafts = useLatestDrafts(games);
  return <DraftList drafts={drafts} games={games} compact />;
}

/** Au hub, un seul chemin prioritaire : reprendre si possible, sinon lancer.
 * Ne jamais toucher au stockage de partie depuis ces liens. */
export function PlayEntryActions({ games }: Props) {
  const drafts = useLatestDrafts(games);
  return (
    <div className="min-w-0 space-y-4">
      <DraftList drafts={drafts} games={games} />
      <section aria-labelledby="new-play-title" className="space-y-3">
        <h2 id="new-play-title" className="font-heading text-xl font-bold">Une nouvelle partie</h2>
        <div className="grid min-w-0 gap-3 min-[380px]:grid-cols-2">
          <Link href="/parties/nouvelle?mode=direct" data-play-primary={drafts.length === 0 ? "true" : undefined}
            className={cn("flex min-h-32 min-w-0 flex-col items-start gap-2 rounded-xl border bg-card p-4 hover:bg-accent/50",
              drafts.length === 0 && "border-primary ring-1 ring-primary")}>
            <Play className="size-6 shrink-0 text-primary" aria-hidden />
            <strong className="font-heading text-lg leading-tight">Lancer une partie</strong>
            <span className="text-sm text-muted-foreground">Compter en direct, le téléphone sur la table.</span>
          </Link>
          <Link href="/parties/nouvelle?mode=fini"
            className="flex min-h-32 min-w-0 flex-col items-start gap-2 rounded-xl border bg-card p-4 hover:bg-accent/50">
            <ClipboardCheck className="size-6 shrink-0 text-primary" aria-hidden />
            <strong className="font-heading text-lg leading-tight">Saisir un résultat</strong>
            <span className="text-sm text-muted-foreground">La partie est déjà terminée.</span>
          </Link>
        </div>
        <Link href="/parties/nouvelle?hors=1" className="inline-flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          <Dices className="size-4 shrink-0" aria-hidden /> Partie hors collection
        </Link>
      </section>
    </div>
  );
}
