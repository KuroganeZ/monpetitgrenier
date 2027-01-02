import Link from "next/link";
import {eclipseReferenceEnabled,eclipseReferenceOwnerAllowed} from "@/server/griotte-eclipse-reference";
import { consultationOwnerAllowed } from "@/server/griotte-consultation";
import { arbiterEnabled } from "@/server/griotte-arbiter";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Mascot } from "@/components/shared/mascot";
import { GuidePicker } from "@/components/nav/guide-picker";
import { pageTitle } from "@/lib/page-title";
import { listOwnerGuideCatalog } from "@/server/rules-guide";
import { rawQuarantineEnabled, rawRulesQuarantined, rawRulesFamilyProtected, RAW_RULES_NOTICE } from "@/server/griotte-raw-quarantine";
import { getSafeSessionModes } from "@/server/griotte-safe-store";
import { db } from "@/lib/db";
import { GriotteHome } from "@/components/rules-guide/griotte-unified-nav";
import { griotteGameHref, parseGriotteMode, unifiedGriotteEnabled } from "@/lib/griotte/unified-navigation";
import { listLiveParties } from "@/server/griotte-party";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("Griotte") };

export default async function GriottePage({searchParams}:{searchParams:Promise<{mode?:string|string[]}>}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const ownerId = session.user.id;
  const unified=unifiedGriotteEnabled();
  const catalog = await listOwnerGuideCatalog();
  const quarantine = unified||rawQuarantineEnabled();
  const visible = quarantine
    ? (await Promise.all(catalog.map(async guide => ({ guide, blocked: await (unified?rawRulesFamilyProtected(guide.id):rawRulesQuarantined(guide.id)) })))).filter(row => !row.blocked).map(row => row.guide)
    : catalog;
  const arcs = quarantine ? await db.game.findFirst({ where: { bggId: 359871, parentGameId: null, partedAt: null }, select: { id: true } }) : null;
  const modes = arcs ? await getSafeSessionModes(ownerId, arcs.id) : [];
  if(unified){
    const intent=parseGriotteMode((await searchParams).mode);
    const parties=await listLiveParties(ownerId);
    const choices=visible.map(g=>({...g,href:griotteGameHref(g.id,intent),searchHref:griotteGameHref(g.id,intent??"consulter")}));
    if(arcs&&modes.length&&!choices.some(g=>g.id===arcs.id)){
      const row=await db.game.findUnique({where:{id:arcs.id},select:{id:true,name:true,imageUrl:true,thumbnailUrl:true}});
      if(row)choices.unshift({...row,updatedAt:"",href:griotteGameHref(row.id,intent),searchHref:griotteGameHref(row.id,intent??"consulter")});
    }
    return <GriotteHome intent={intent} parties={parties.length>0?<section className="space-y-2 rounded-xl border border-primary/40 bg-card p-4"><h2 className="font-heading text-lg font-bold">En partie</h2>{parties.map(p=><Link key={p.id} href={`/griotte/jeu/${encodeURIComponent(p.gameId)}?party=${encodeURIComponent(p.id)}`} prefetch={false} className="flex min-h-11 items-center gap-2 rounded-lg border px-3 font-semibold">{p.gameName} · {p.roster.length} joueurs <span className="ml-auto text-primary">Reprendre →</span></Link>)}</section>:null}>
      {quarantine&&!modes.length&&(arcs||visible.length!==catalog.length)&&<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{RAW_RULES_NOTICE}</p>}
      <GuidePicker guides={choices} searchTopics/>
    </GriotteHome>;
  }
  return (
    <div className="space-y-6 py-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-title">Griotte</h1>
          <p className="mt-1 max-w-[70ch] text-muted-foreground">Apprendre un jeu ou trouver une règle à table.</p>
        </div>
        <Mascot state="chercher" size={64} />
      </header>
      {arcs && modes.length > 0 && <Link href={`/library/${arcs.id}/griotte`} prefetch={false} className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Arcs · parcours de règles protégé</Link>}
      {quarantine && !modes.length && (arcs || visible.length !== catalog.length) && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{RAW_RULES_NOTICE}</p>}
      {await consultationOwnerAllowed(session.user.id,"arcs") && <Link href="/griotte/consulter/arcs" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Arcs</Link>}
      {await consultationOwnerAllowed(session.user.id,"eternal") && <Link href="/griotte/consulter/eternal" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Eternal Decks</Link>}
      {(eclipseReferenceEnabled()?await eclipseReferenceOwnerAllowed(ownerId):await consultationOwnerAllowed(ownerId,"eclipse")) && <Link href="/griotte/consulter/eclipse" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · Éclipse</Link>}
      {await consultationOwnerAllowed(session.user.id) && <Link href="/griotte/consulter" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Root</Link>}
      {arbiterEnabled() && <Link href="/griotte/arbitrer" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Arbitrer une situation · pilote Griotte</Link>}
      <GuidePicker guides={visible} />
    </div>
  );
}
