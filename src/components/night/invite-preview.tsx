// Ce que voit un invité AVANT de donner son prénom : qui vient déjà et à
// quoi on jouera. Un simple champ « prénom » sous un titre ne dit pas si
// la soirée donne envie ; quelques visages et quelques boîtes, si.
//
// Server Component : les personnages sont des SVG rendus ici, les boîtes
// des images. Rien n'apparaît s'il n'y a encore personne ni aucun jeu.

import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatarStack } from "@/components/player/player-avatar";
import { whoIsComing } from "@/lib/who-is-coming";

/** Nombre de boîtes montrées avant « +N ». */
const MAX_GAMES = 4;

type PreviewGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
};

export function InvitePreview({
  comingNames,
  games,
}: {
  /** Prénoms des invités qui ont répondu oui. */
  comingNames: string[];
  games: PreviewGame[];
}) {
  if (comingNames.length === 0 && games.length === 0) return null;

  const shown = games.slice(0, MAX_GAMES);
  const moreGames = games.length - shown.length;

  return (
    <div className="space-y-4 rounded-lg bg-muted/50 p-4">
      {comingNames.length > 0 ? (
        <div className="flex items-center gap-3">
          <PlayerAvatarStack names={comingNames} size={32} max={4} />
          <p className="text-sm">{whoIsComing(comingNames)}</p>
        </div>
      ) : null}

      {games.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Au programme
          </p>
          <ul className="flex items-center gap-2">
            {shown.map((g) => (
              <li
                key={g.id}
                className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10"
              >
                {(g.imageUrl ?? g.thumbnailUrl) ? (
                  <GameImage
                    imageUrl={g.imageUrl}
                    thumbnailUrl={g.thumbnailUrl}
                    sizes="48px"
                    fit="contain"
                  />
                ) : (
                  <GamePlaceholder
                    name={g.name}
                    size="sm"
                    className="size-full"
                  />
                )}
                <span className="sr-only">{g.name}</span>
              </li>
            ))}
            {moreGames > 0 ? (
              <li className="text-sm font-semibold tabular-nums">
                +{moreGames}
              </li>
            ) : null}
          </ul>
          <p aria-hidden className="line-clamp-2 text-xs text-muted-foreground">
            {shown.map((g) => g.name).join(" · ")}
            {moreGames > 0 ? " · …" : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
