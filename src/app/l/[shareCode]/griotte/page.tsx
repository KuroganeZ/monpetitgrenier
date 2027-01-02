import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, Search } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { RateLimited } from "@/components/shared/rate-limited";
import { checkRateLimit } from "@/lib/rate-limit";
import { listWorkspaceGuestGuides } from "@/server/rules-guide";
import { resolveLibraryAccess } from "@/server/library-share";
import { catalogueAuthorityEnabled, catalogueRegistered } from "@/server/griotte-catalogue-authority";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Griotte · Espace invité" };
export default async function GuestGriottePage({ params, searchParams }: {
  params: Promise<{ shareCode: string }>; searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { shareCode } = await params;
  const value = (await searchParams).q;
  const query = (typeof value === "string" ? value : value?.[0] ?? "").trim().slice(0, 100);
  const base = `/l/${shareCode}`;
  const limited = checkRateLimit(`guest-griotte:${shareCode}`, { limit: 90, windowMs: 60_000 });
  if (!limited.allowed) return <RateLimited retryAfterMs={limited.retryAfterMs} backHref={base} backLabel="La ludothèque" />;
  const guides = await listWorkspaceGuestGuides(shareCode, query);
  if (!guides) notFound();
  const access = await resolveLibraryAccess(shareCode);
  if (!access?.workspace) notFound();
  const reviewed = new Set(catalogueAuthorityEnabled() ? (await Promise.all(guides.map(async g => await catalogueRegistered(access.ownerId, g.id) ? g.id : null))).filter(id => id !== null) : []);
  return <div className="space-y-5">
    <header className="flex items-center justify-between gap-3">
      <div><h1 className="text-title">Griotte</h1><p className="mt-1 text-muted-foreground">Apprendre un jeu, trouver une règle ou son explication.</p></div>
      <Mascot state="chercher" size={64} />
    </header>
    <form method="get" action={`${base}/griotte`} role="search" className="flex items-center gap-2">
      <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">Rechercher un jeu, une règle ou un terme</span>
        <input type="search" name="q" defaultValue={query} maxLength={100} placeholder="Un jeu, une règle, un terme…" className="w-full min-w-0 bg-transparent outline-none" />
      </label>
      <button type="submit" className="min-h-12 rounded-lg bg-primary px-3 font-semibold text-primary-foreground">Chercher</button>
    </form>
    <p className="text-sm text-muted-foreground">{guides.length} guide{guides.length !== 1 ? "s" : ""}{query ? " correspondant à la recherche" : " disponible" + (guides.length !== 1 ? "s" : "")}. La vérification sourcée apparaît pour les jeux qualifiés. Les parcours protégés et les arbitrages nécessitant une session de l’hôte ne sont pas ouverts ici.</p>
    {guides.length ? <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{guides.map(g => {
      const href = `${base}/jeux/${g.id}/guide`;
      return <li key={g.id} className="min-w-0 rounded-xl border bg-card p-3">
        <div className="flex items-center gap-3"><span className="relative size-16 shrink-0 overflow-hidden rounded-lg">{g.imageUrl || g.thumbnailUrl ? <GameImage imageUrl={g.imageUrl} thumbnailUrl={g.thumbnailUrl} sizes="64px" fit="contain" /> : <GamePlaceholder name={g.name} size="sm" className="size-full" />}</span>
          <div className="min-w-0"><h2 className="break-words font-heading text-lg font-bold">{g.name}</h2>{g.hits.length > 0 && <p className="break-words text-sm text-muted-foreground">{g.hits.join(" · ")}</p>}</div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2"><a href={g.learning ? `${href}/decouvrir` : href} className="flex min-h-11 items-center justify-center rounded-lg border px-2 text-sm font-semibold text-primary">Apprendre<span className="sr-only"> {g.name}</span></a><a href={query && g.hits.length ? `${href}?q=${encodeURIComponent(query)}` : href} className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-2 text-sm font-semibold text-primary-foreground">Consulter<span className="sr-only"> {g.name}</span></a>{reviewed.has(g.id) && <a href={`${base}/griotte/reference/${g.id}${query ? `?q=${encodeURIComponent(query)}` : ""}`} className="col-span-2 flex min-h-11 items-center justify-center rounded-lg border border-primary px-2 text-sm font-bold text-primary">Vérifier une règle (sources)<span className="sr-only"> {g.name}</span></a>}</div>
      </li>;
    })}</ul> : <div className="space-y-2 rounded-xl border bg-card p-6"><BookOpen className="size-8 text-primary" aria-hidden /><h2 className="font-heading text-xl font-bold">Aucun guide disponible</h2><p className="text-muted-foreground">Essaie un autre terme ou reviens à la ludothèque.</p><a href={base} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Voir la ludothèque</a></div>}
  </div>;
}
