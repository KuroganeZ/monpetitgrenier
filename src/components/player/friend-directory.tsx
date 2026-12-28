import Link from "next/link";
import { ChevronRight, Plus, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import type { PlayerSummary } from "@/server/players";
import { formatRelativeTime } from "@/lib/format-date";
import { playerCountsLine } from "@/lib/player-stats";
import { nameKey } from "@/lib/tablemates";
import { cn } from "@/lib/utils";

export function friendQueryParams(q: unknown, tri: unknown) {
  return { query: typeof q === "string" ? q.trim() : "",
    sort: tri === "nom" || tri === "recent" ? tri : "parties" };
}

export function friendHref(id: string | null, query: string, sort: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (sort !== "parties") params.set("tri", sort);
  const base = id ? "/amis/" + encodeURIComponent(id) : "/amis";
  return params.size ? base + "?" + params : base;
}

export function filterFriends(everyone: PlayerSummary[], query: string, sort: string) {
  const players = everyone.filter(p => nameKey(p.name).includes(nameKey(query)));
  if (sort === "nom") players.sort((a,b) => a.name.localeCompare(b.name, "fr"));
  if (sort === "recent") players.sort((a,b) => (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0));
  return players;
}

export function FriendDirectory({ players, hasFriends, query, sort, selected }: {
  players: PlayerSummary[]; hasFriends: boolean; query: string; sort: string; selected?: string;
}) {
  return (
    <section aria-label="Carnet des amis" className="min-w-0 space-y-3">
      <form action="/amis" method="get" className="flex flex-wrap gap-2">
        <input type="search" name="q" defaultValue={query} key={query} aria-label="Rechercher un ami"
          placeholder="Rechercher un prénom…" className="min-h-11 min-w-0 flex-[1_1_10rem] rounded-lg border border-field bg-card px-3 text-base" />
        <select name="tri" aria-label="Trier les amis" key={sort} defaultValue={sort}
          className="min-h-11 min-w-0 flex-[1_1_9rem] rounded-lg border border-field bg-card px-2">
          <option value="parties">Plus de parties</option>
          <option value="recent">Dernière partie</option>
          <option value="nom">Prénom</option>
        </select>
        <button className="min-h-11 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">Afficher</button>
      </form>
      {query && <Link href={friendHref(null, "", sort)} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">Effacer la recherche</Link>}
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{players.length} joueur{players.length > 1 ? "s" : ""}</h2>
        <span className="text-xs text-muted-foreground">Choisir un profil</span>
      </div>
      {!hasFriends ? (
        <EmptyState icon={Users} title="Ton carnet est vide"
          description="Il se remplit tout seul : enregistre une partie avec des prénoms, et chaque joueur y apparaîtra."
          action={<Link href="/parties/nouvelle" className={buttonVariants()}><Plus />Enregistrer une partie</Link>} />
      ) : !players.length ? (
        <EmptyState icon={Users} title="Aucun prénom trouvé" description="Essaie un autre prénom."
          action={<Link href={friendHref(null, "", sort)} className={buttonVariants({ variant: "outline" })}>Réinitialiser</Link>} />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" data-friend-directory>
          {players.map(p => {
            const vu = formatRelativeTime(p.lastPlayedAt);
            return <li key={p.id} className={cn("min-w-0 rounded-xl border bg-card", p.id === selected && "lg:border-primary lg:bg-accent")}>
              <Link href={friendHref(p.id, query, sort)} aria-current={p.id === selected ? "true" : undefined}
                className="flex min-h-[5rem] items-center gap-3 rounded-xl px-3 py-4 hover:bg-accent">
                <PlayerAvatar name={p.name} size={44} plain />
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="font-heading leading-snug font-bold wrap-anywhere">{p.name}</span>
                  <span className="text-xs leading-snug text-muted-foreground wrap-anywhere">{playerCountsLine(p)}</span>
                  {vu && <span className="text-xs text-muted-foreground">{vu}</span>}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>;
          })}
        </ul>
      )}
    </section>
  );
}
