// La ludothèque partagée : la collection en lecture seule, pour des amis
// sans compte. Les cartes de jeu du propriétaire, une recherche par nom et
// un filtre par nombre de joueurs, dans l'URL (?q=, ?joueurs=).
//
// Ce qui n'y est pas : notes perso, prix, rangement, prêts, parties
// (cf. server/library-share.ts).

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Search, SearchX } from "lucide-react";
import { GameCover } from "@/components/library/game-cover";
import { EmptyState } from "@/components/shared/empty-state";
import { RateLimited } from "@/components/shared/rate-limited";
import { checkRateLimit } from "@/lib/rate-limit";
import { cn } from "@/lib/utils";
import { getSharedLibrary, resolveLibraryAccess } from "@/server/library-share";
import { WorkspaceCatalogue } from "@/components/library/workspace-catalogue";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ludothèque — Mon Petit Grenier",
};

/** Les nombres de joueurs proposés en filtre ; 6 veut dire « 6 ou plus ». */
const PLAYER_CHOICES = [1, 2, 3, 4, 5, 6] as const;

type Props = {
  params: Promise<{ shareCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export default async function SharedLibraryPage({ params, searchParams }: Props) {
  const { shareCode } = await params;
  const sp = await searchParams;

  const rl = checkRateLimit(`ludo:${shareCode}`, { limit: 300, windowMs: 60_000 });
  if (!rl.allowed) {
    return <RateLimited retryAfterMs={rl.retryAfterMs} backHref={`/l/${shareCode}`} backLabel="La ludothèque" />;
  }

  const access = await resolveLibraryAccess(shareCode);
  if (!access) notFound();
  if (access.workspace) return <WorkspaceCatalogue shareCode={shareCode} searchParams={sp}/>;
  const library = await getSharedLibrary(shareCode);
  if (!library) notFound();

  const q = one(sp.q).trim().slice(0, 80);
  const playersRaw = Number.parseInt(one(sp.joueurs), 10);
  const players = PLAYER_CHOICES.includes(playersRaw as (typeof PLAYER_CHOICES)[number])
    ? playersRaw
    : null;

  const needle = q.toLocaleLowerCase("fr");
  const shown = library.games.filter((g) => {
    if (needle && !g.name.toLocaleLowerCase("fr").includes(needle)) return false;
    if (players != null) {
      // « 6 » = six ou plus : un jeu jusqu'à 8 joueurs en fait partie.
      if (players === 6) return g.maxPlayers >= 6;
      return g.minPlayers <= players && g.maxPlayers >= players;
    }
    return true;
  });

  const base = `/l/${shareCode}`;
  const hrefWith = (next: { joueurs?: number | null }) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    const j = next.joueurs === undefined ? players : next.joueurs;
    if (j != null) params.set("joueurs", String(j));
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-1">
        <h1 className="text-title">La ludothèque de {library.ownerName}</h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          {shown.length === library.games.length
            ? `${library.games.length} jeu${library.games.length > 1 ? "x" : ""}`
            : `${shown.length} sur ${library.games.length} jeux`}
        </p>
      </div>

      {/* Recherche : un simple formulaire GET, qui garde le filtre joueurs. */}
      <form action={base} className="flex gap-2" role="search">
        {players != null ? <input type="hidden" name="joueurs" value={players} /> : null}
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Chercher un jeu</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Chercher un jeu"
            className="h-11 w-full rounded-lg border border-field bg-card pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </form>

      <nav aria-label="Nombre de joueurs" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[null, ...PLAYER_CHOICES].map((n) => {
          const active = players === n;
          return (
            <Link
              key={n ?? "tous"}
              href={hrefWith({ joueurs: n })}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center rounded-lg border px-4 font-heading text-[15px] font-bold tracking-wide transition",
                active
                  ? "border-ink bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-accent",
              )}
            >
              {n == null ? "Tous" : n === 6 ? "6 et +" : `À ${n}`}
            </Link>
          );
        })}
      </nav>

      {shown.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Aucun jeu ne correspond"
          description="Essaie un autre nom ou un autre nombre de joueurs."
          action={
            <Link href={base} className="text-sm font-medium underline underline-offset-4">
              Tout afficher
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
          {shown.map((g) => (
            <GameCover
              key={g.id}
              game={g}
              playCount={0}
              neverPlayed={false}
              hideRating={!library.workspace}
              href={`${base}/jeux/${g.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
