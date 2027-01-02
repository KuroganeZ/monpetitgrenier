import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { consultationEnabled, consultationOwnerAllowed,consultationOwnerGameId } from "@/server/griotte-consultation";
import {eclipseReferenceEnabled,eclipseReferenceOwnerAllowed,eclipseReferenceOwnerGameId} from "@/server/griotte-eclipse-reference";
import {EclipseReference} from "./eclipse-reference";
import {GriotteModeStrip} from "@/components/rules-guide/griotte-unified-nav";
import { unifiedGriotteEnabled } from "@/lib/griotte/unified-navigation";
import { ManualConsultation } from "./manual-consultation";
export const dynamic = "force-dynamic";
export default async function ManualConsultationPage({params,searchParams}:{params:Promise<{path?:string[]}>;searchParams:Promise<{q?:string|string[]}>}){
 if(!consultationEnabled()&&!eclipseReferenceEnabled())notFound();
 const ownerId=(await auth())?.user?.id;
 if(!ownerId)redirect("/login");
 const raw=(await params).path??[];
 const game=raw[0]==="eclipse"?"eclipse":raw[0]==="eternal"?"eternal":raw[0]==="arcs"?"arcs":"root";
 const path=game==="root"?raw:raw.slice(1);
 if(game==="eclipse"&&eclipseReferenceEnabled()){
  if(path.length||!await eclipseReferenceOwnerAllowed(ownerId))notFound();
  const q=(await searchParams).q;
  const gameId=unifiedGriotteEnabled()?await eclipseReferenceOwnerGameId(ownerId):null;
  return <>{gameId&&<GriotteModeStrip gameId={gameId} mode="consulter"/>}<EclipseReference initialQuery={typeof q==="string"?q.slice(0,120):""}/></>;
 }
 if(!consultationEnabled())notFound();
 if(!await consultationOwnerAllowed(ownerId,game))notFound();
 if(path.length>0&&(path.length!==2||!["theme","fiche"].includes(path[0])||!/^[a-z0-9-]{1,100}$/.test(path[1])))notFound();
 const gameId=unifiedGriotteEnabled()?await consultationOwnerGameId(ownerId,game):null;
 return <>{gameId&&<GriotteModeStrip gameId={gameId} mode="consulter"/>}<ManualConsultation key={game} game={game}/></>;
}
