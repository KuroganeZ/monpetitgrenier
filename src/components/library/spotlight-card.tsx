// Le jeu mis en avant sous « Ce soir, on sort quoi ? » : une grande carte
// de jeu couchée, avec la raison de sa présence (« Joué 1 seule fois »),
// son nom en capitales et l'essentiel en toutes lettres.
//
// Même papier clair et même cadre léger que les cartes de la grille
// (game-cover.tsx). Le choix du jeu est fait par pickSpotlight
// (lib/spotlight.ts) ; ce composant ne fait qu'afficher.
//
// Server Component : un simple lien.

import Link from "next/link";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import {
  formatBestPlayers,
  formatDurationWords,
  formatLevel,
  formatPlayersLong,
} from "@/lib/format-game";
import { isFavorite } from "@/lib/rating";
import { cn } from "@/lib/utils";

type Props = {
  game: {
    id: string;
    name: string;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    minPlayers: number;
    maxPlayers: number;
    bestPlayers: number[];
    durationMin: number | null;
    durationMax: number | null;
    complexity: number | null;
    personalNote?: { rating: number | null } | null;
  };
  /** Pourquoi ce jeu : « Jamais sorti », « Pas sorti depuis 8 mois »… */
  reason: string;
};

export function SpotlightCard({ game, reason }: Props) {
  const idealAt = formatBestPlayers(game.bestPlayers);
  const facts = [
    formatDurationWords(game.durationMin, game.durationMax),
    formatLevel(game.complexity),
  ].filter(Boolean);

  return (
    <Link
      href={`/library/${game.id}`}
      className="group block rounded-2xl outline-offset-4"
    >
      <div className="flex gap-3 rounded-2xl border border-paper-edge bg-paper p-2 text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)] transition-[translate,box-shadow] duration-150 ease-glide motion-safe:group-active:translate-y-1 group-active:shadow-none md:motion-safe:group-hover:-translate-y-0.5 md:group-hover:shadow-[0_6px_0_var(--paper-shadow)]">
        <div className="relative size-32 shrink-0 sm:size-40">
          <div className="relative size-full overflow-hidden rounded-xl bg-paper-tint">
            {game.imageUrl ?? game.thumbnailUrl ? (
              <GameImage
                imageUrl={game.imageUrl}
                thumbnailUrl={game.thumbnailUrl}
                sizes="(min-width: 640px) 160px, 128px"
                fit="contain"
              />
            ) : (
              <GamePlaceholder name={game.name} className="size-full" />
            )}
          </div>
          {isFavorite(game.personalNote?.rating) ? (
            // Collé de travers et débordant de la carte, comme une
            // étiquette de vidéoclub.
            <span className="absolute top-2.5 -left-3 -rotate-[5deg] bg-mustard-300 px-2 py-0.5 font-heading text-xs font-extrabold tracking-wide text-paper-foreground">
              Coup de cœur
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 py-1 pr-1">
          <div className="space-y-1">
            <p className="text-[11px] leading-4 font-bold tracking-wider text-paper-accent uppercase">
              {reason}
            </p>
            {/* Un nom long (« Dune : Imperium - Uprising ») passe en plus
                petit et sur trois lignes, au lieu d'être coupé. */}
            <p
              className={cn(
                "font-heading leading-[0.92] font-black text-balance [font-stretch:62.5%]",
                game.name.length > 18
                  ? "line-clamp-3 text-2xl sm:text-3xl"
                  : "line-clamp-2 text-3xl sm:text-4xl",
              )}
            >
              {game.name}
            </p>
            <p className="text-[13px] leading-snug font-medium">
              {formatPlayersLong(game.minPlayers, game.maxPlayers)}
              {idealAt ? ` · idéal à ${idealAt}` : ""}
              {facts.length > 0 ? (
                <>
                  <br />
                  {facts.join(" · ")}
                </>
              ) : null}
            </p>
          </div>
          <span className="self-start rounded-lg bg-paper-foreground px-3 py-1.5 font-heading text-sm leading-none font-extrabold tracking-wide text-paper">
            Voir la fiche
          </span>
        </div>
      </div>
    </Link>
  );
}
