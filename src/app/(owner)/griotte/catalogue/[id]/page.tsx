import Link from "next/link";
import {auth} from "@/auth";
import {db} from "@/lib/db";
import {notFound,redirect} from "next/navigation";
import {catalogueRegistered} from "@/server/griotte-catalogue-authority";
import {getLiveParty} from "@/server/griotte-party";
import {unifiedGriotteEnabled,griotteGameHref} from "@/lib/griotte/unified-navigation";
import {GriotteModeStrip} from "@/components/rules-guide/griotte-unified-nav";
import {CatalogueReference} from "./reference";
import {CATALOGUE_QUERY_MAX} from "@/lib/griotte/qualified-navigation";
export const dynamic="force-dynamic";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{q?:string;party?:string}>}){
 if(!unifiedGriotteEnabled())notFound();
 const owner=(await auth())?.user?.id;if(!owner)redirect("/login");
 const {id}=await params;const {q,party}=await searchParams;
 const live=party?await getLiveParty(owner,party):null;if(party&&(!live||live.gameId!==id))notFound();
 if(!await catalogueRegistered(owner,id))notFound();
 const game=await db.game.findUnique({where:{id},select:{name:true}});if(!game)notFound();
 return <main className="mx-auto max-w-5xl min-w-0 space-y-4 py-4"><nav aria-label="Fil d’Ariane" className="flex flex-wrap gap-2 text-sm"><Link href="/griotte">Griotte</Link><span aria-hidden>›</span><Link href={griotteGameHref(id)+(live?`?party=${encodeURIComponent(live.id)}`:"")}>{game.name}</Link><span aria-hidden>›</span><span>Consulter</span></nav><h1 className="font-heading text-2xl font-bold">Consulter les règles</h1><p className="text-sm text-muted-foreground">{game.name}{live?` · Partie liée (${live.roster.length} joueurs)`:""} · Référence documentaire, pas un arbitrage automatique.</p><GriotteModeStrip gameId={id} partyId={live?.id} mode="consulter"/><CatalogueReference gameId={id} initialQuery={typeof q==="string"?q.slice(0,CATALOGUE_QUERY_MAX):""}/></main>;
}
