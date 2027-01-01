import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { consultationEnabled, consultationOwnerAllowed } from "@/server/griotte-consultation";
import {eclipseReferenceEnabled,eclipseReferenceOwnerAllowed} from "@/server/griotte-eclipse-reference";
import {EclipseReference} from "./eclipse-reference";
import { ManualConsultation } from "./manual-consultation";
export const dynamic = "force-dynamic";
export default async function ManualConsultationPage({params}:{params:Promise<{path?:string[]}>}){
 if(!consultationEnabled()&&!eclipseReferenceEnabled())notFound();
 const ownerId=(await auth())?.user?.id;
 if(!ownerId)redirect("/login");
 const raw=(await params).path??[];
 const game=raw[0]==="eclipse"?"eclipse":raw[0]==="eternal"?"eternal":raw[0]==="arcs"?"arcs":"root";
 const path=game==="root"?raw:raw.slice(1);
 if(game==="eclipse"&&eclipseReferenceEnabled()){
  if(path.length||!await eclipseReferenceOwnerAllowed(ownerId))notFound();
  return <EclipseReference/>;
 }
 if(!consultationEnabled())notFound();
 if(!await consultationOwnerAllowed(ownerId,game))notFound();
 if(path.length>0&&(path.length!==2||!["theme","fiche"].includes(path[0])||!/^[a-z0-9-]{1,100}$/.test(path[1])))notFound();
 return <ManualConsultation key={game} game={game}/>;
}
