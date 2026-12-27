// Ce que voit l’invité avant de rejoindre ou de donner un RSVP. On garde
// les visages déjà présents, et la lecture des jeux (fiche/règles) reste
// possible sans participer. Tous les contrôles de mutation restent dans
// le parcours d'inscription et de réponse.
import Link from "next/link";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { PlayerAvatarStack } from "@/components/player/player-avatar";
import { whoIsComing } from "@/lib/who-is-coming";
import { GuestGameLinks, guestGameHrefs } from "@/components/night/guest-game-links";
import { NO_MATERIAL, type RulesMaterial } from "@/lib/night-prep";
import { formatDuration, formatPlayers } from "@/lib/format-game";

type PreviewGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number | null;
  durationMax: number | null;
};

export function GuestGameBrowse({ shareCode, games, material }: {
  shareCode: string;
  games: PreviewGame[];
  material: ReadonlyMap<string, RulesMaterial>;
}) {
  if (!games.length) return null;
  return (
    <section aria-label="Découvrir les jeux proposés" className="space-y-3">
      <h2 className="font-heading text-lg font-bold">Découvrir les jeux proposés ({games.length})</h2>
      <p className="text-sm text-muted-foreground">Tu peux consulter les fiches et les règles sans voter.</p>
      <ul className="space-y-2">
        {games.map(g => {
          const links = guestGameHrefs(shareCode, g.id, material.get(g.id) ?? NO_MATERIAL);
          const duration = formatDuration(g.durationMin, g.durationMax);
          return (
            <li key={g.id} className="min-w-0 space-y-3 rounded-lg border bg-card p-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
                  {(g.imageUrl ?? g.thumbnailUrl) ? <GameImage imageUrl={g.imageUrl} thumbnailUrl={g.thumbnailUrl} sizes="56px" fit="contain" /> :
                    <GamePlaceholder name={g.name} size="sm" className="size-full" />}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={links.detail} className="inline-flex min-h-11 items-center font-semibold break-words underline underline-offset-4">{g.name}</Link>
                  <p className="text-sm text-muted-foreground">{formatPlayers(g.minPlayers, g.maxPlayers)} joueurs{duration ? ` · ${duration}` : ""}</p>
                </div>
              </div>
              <GuestGameLinks detailHref={links.detail} rulesHref={links.rules} gameName={g.name} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function InvitePreview({ comingNames, games, shareCode, material }: {
  comingNames: string[];
  games: PreviewGame[];
  shareCode: string;
  material: ReadonlyMap<string, RulesMaterial>;
}) {
  if (!comingNames.length && !games.length) return null;
  return (
    <div className="space-y-4">
      {comingNames.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-ticket/45 p-3">
          <PlayerAvatarStack names={comingNames} size={32} max={4} />
          <p className="text-sm">{whoIsComing(comingNames)}</p>
        </div>
      ) : null}
      <GuestGameBrowse shareCode={shareCode} games={games} material={material} />
    </div>
  );
}
