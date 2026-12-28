import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerPlayerName } from "@/server/page-titles";
import { listPlayers } from "@/server/players";
import { FriendProfile } from "@/components/player/friend-profile";
import { FriendDirectory, filterFriends, friendHref, friendQueryParams } from "@/components/player/friend-directory";
import { JournalNav } from "@/components/journal/journal-chrome";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: pageTitle(await ownerPlayerName(id), "Mes amis") };
}

export default async function FriendPage({ params, searchParams }: {
  searchParams: Promise<{ avec?: string; jeu?: string; q?: string; tri?: string }>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { avec, jeu, q, tri } = await searchParams;
  const everyone = await listPlayers();
  if (!everyone.some(p => p.id === id)) notFound();
  const { query, sort } = friendQueryParams(q, tri);
  const players = filterFriends(everyone, query, sort);
  return (
    <div className="min-w-0 space-y-5 py-4">
      <JournalNav current="/amis" />
      <div className="hidden lg:block">
        <p className="font-display text-5xl leading-none font-bold uppercase text-primary">Mes amis</p>
      </div>
      <Link href={friendHref(null, query, sort)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary lg:hidden">
        <ArrowLeft className="size-4" aria-hidden /> Mes amis
      </Link>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,1fr)]">
        <div className="hidden min-w-0 lg:block">
          <FriendDirectory players={players} hasFriends={everyone.length > 0} query={query} sort={sort} selected={id} />
        </div>
        <FriendProfile key={id} id={id} everyone={everyone} avec={avec} jeu={jeu} page />
      </div>
    </div>
  );
}
