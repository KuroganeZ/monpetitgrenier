// Mes amis — le carnet, enfin visible.
//
// Le carnet se remplit tout seul à chaque partie saisie : on n'y AJOUTE
// personne à la main, et c'est voulu (cf. logFinishedPlayAction). Cet
// écran sert à ce qui ne peut pas être automatique : corriger un prénom,
// réunir deux fiches d'une même personne, en retirer une.

import { nameKey } from "@/lib/tablemates";
import Link from "next/link";
import { ChevronRight, Plus, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { listPlayers } from "@/server/players";
import { playerCountsLine } from "@/lib/player-stats";
import { formatRelativeTime } from "@/lib/format-date";

export const metadata = {
  title: "Mes amis — Mon Petit Grenier",
};

export default async function FriendsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; tri?: string }>;
}) {
  const { q, tri } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const everyone = await listPlayers();
  const players = everyone.filter(p => nameKey(p.name).includes(nameKey(query)));
  if (tri === "nom") players.sort((a,b) => a.name.localeCompare(b.name, "fr"));
  if (tri === "recent") players.sort((a,b) => (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0));

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="space-y-4 rounded-3xl bg-[#123d35] p-5 text-[#fff9ed]">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-serif text-3xl">Mes amis</h1>
          <Link className="text-sm font-bold text-[#ffcd83]" href="/leaderboard">Classements →</Link>
        </div>
        <p className="text-sm">Retrouve tes partenaires de jeu et compare vos parties en commun.</p>
        <form action="/amis" method="get" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input type="search" name="q" defaultValue={query} key={query} aria-label="Rechercher un ami" placeholder="Rechercher un prénom" className="col-span-2 min-w-0 h-11 rounded-xl bg-[#fff9ed] px-3 text-[#123d35]" />
          <select name="tri" aria-label="Trier les amis" defaultValue={tri} className="h-11 min-w-0 rounded-xl bg-[#fff9ed] px-2 text-[#123d35]">
            <option value="parties">Plus de parties</option>
            <option value="recent">Dernière partie</option>
            <option value="nom">Prénom</option>
          </select>
          <button className="rounded-xl bg-[#ffcd83] px-4 font-semibold text-[#123d35]">Afficher</button>
        </form>
      </header>
      {query && <Link href="/amis" className="text-sm underline">Effacer la recherche</Link>}
      {everyone.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Ton carnet est vide"
          description="Il se remplit tout seul : enregistre une partie avec des prénoms, et chaque joueur y apparaîtra."
          action={
            <Link href="/parties/nouvelle" className={buttonVariants()}>
              <Plus />
              Enregistrer une partie
            </Link>
          }
        />
      ) : !players.length ? <p>Aucun prénom trouvé.</p> : (
        <ul key={query} className="grid gap-3 motion-safe:animate-in motion-safe:fade-in sm:grid-cols-2">
          {players.map((p) => {
            const vu = formatRelativeTime(p.lastPlayedAt);
            return (
              <li key={p.id} className="rounded-2xl border bg-card shadow-xs">
                <Link
                  href={`/amis/${p.id}`}
                  className="flex min-h-16 items-center gap-3 px-3 py-2 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  <PlayerAvatar name={p.name} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {playerCountsLine(p)}
                      {vu ? ` · ${vu}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
