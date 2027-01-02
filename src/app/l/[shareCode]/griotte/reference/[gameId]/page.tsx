import { GriotteModeStrip } from "@/components/rules-guide/griotte-unified-nav";
import { notFound } from "next/navigation";
import { CATALOGUE_QUERY_MAX } from "@/lib/griotte/qualified-navigation";
import { resolveLibraryAccess } from "@/server/library-share";
import { getGameForLibraryShare } from "@/server/games";
import { catalogueRegistered } from "@/server/griotte-catalogue-authority";
import { CatalogueReference } from "@/app/(owner)/griotte/catalogue/[id]/reference";
export const dynamic = "force-dynamic";
export const metadata = { title: "Vérification sourcée · Griotte invité" };
export default async function WorkspaceGuestReferencePage({ params, searchParams }: {
  params: Promise<{ shareCode: string; gameId: string }>; searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { shareCode, gameId } = await params;
  const access = await resolveLibraryAccess(shareCode);
  if (!access?.workspace || !await catalogueRegistered(access.ownerId, gameId)) notFound();
  const game = await getGameForLibraryShare(shareCode, gameId);
  if (!game?.workspace) notFound();
  const query = (await searchParams).q;
  const base = `/l/${shareCode}/griotte`;
  const current = await resolveLibraryAccess(shareCode);
  if (!current?.workspace || current.ownerId !== access.ownerId) notFound();
  return <section className="mx-auto max-w-5xl min-w-0 space-y-4 py-4">
    <nav aria-label="Fil d’Ariane" className="flex flex-wrap gap-2 text-sm"><a className="font-semibold text-primary" href={base}>Griotte</a><span aria-hidden>›</span><a href={base+"/jeu/"+encodeURIComponent(gameId)}>{game.name}</a><span aria-hidden>›</span><span>Consulter</span></nav>
    <h1 className="font-heading text-2xl font-bold">Consulter les règles</h1>
    <p className="text-sm text-muted-foreground">{game.name} · Consultation documentaire : seules les réponses dont les sources sont vérifiées sont présentées comme telles. Aucun arbitrage automatique. Tes choix de contexte restent sur cette page, sans modifier la partie ou les données de l’hôte.</p>
    <GriotteModeStrip gameId={gameId} mode="consulter" guestBase={`/l/${shareCode}`}/>
    <CatalogueReference gameId={gameId} initialQuery={(typeof query === "string" ? query : query?.[0] ?? "").slice(0,CATALOGUE_QUERY_MAX)} guestEndpoint={`${base}/reference/api`} />
  </section>;
}
