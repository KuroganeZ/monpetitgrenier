import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { listPlayers } from "@/server/players";
import { FriendDirectory, filterFriends, friendQueryParams } from "@/components/player/friend-directory";
import { FriendProfile } from "@/components/player/friend-profile";
import { JournalHeading, JournalNav } from "@/components/journal/journal-chrome";

export const metadata = { title: "Mes amis — Mon Petit Grenier" };

export default async function FriendsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; tri?: string }>;
}) {
  const sp = await searchParams;
  const { query, sort } = friendQueryParams(sp.q, sp.tri);
  const everyone = await listPlayers();
  const players = filterFriends(everyone, query, sort);
  const selected = players[0];
  return (
    <div className="min-w-0 space-y-5 py-4">
      <JournalNav current="/amis" />
      <JournalHeading title="Mes amis" description="Un carnet qui grandit tout seul au fil des parties."
        actions={<Link href="/leaderboard" className={buttonVariants({ variant: "outline" })}>Voir les classements</Link>} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,1fr)]">
        <FriendDirectory players={players} hasFriends={everyone.length > 0} query={query} sort={sort} selected={selected?.id} />
        {selected && <aside aria-label="Fiche joueur" className="hidden min-w-0 lg:block">
          <FriendProfile key={selected.id} id={selected.id} everyone={everyone} />
        </aside>}
      </div>
    </div>
  );
}
