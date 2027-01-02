import {auth} from "@/auth";
import {notFound,redirect} from "next/navigation";
import {getSafeSessionModes,getSafeBaseLearning} from "@/server/griotte-safe-store";
import {GriotteModeStrip} from "@/components/rules-guide/griotte-unified-nav";
import {unifiedGriotteEnabled} from "@/lib/griotte/unified-navigation";
import {SafeGriotteOwner} from "@/components/rules-guide/safe-griotte-owner";

export const dynamic="force-dynamic";
export const metadata={title:"Griotte · Arcs"};
export default async function Page({params}:{params:Promise<{id:string}>}){
 const owner=(await auth())?.user?.id;if(!owner)redirect("/login");
 const {id}=await params;
 const modes=await getSafeSessionModes(owner,id);
 if(!modes.length)notFound();
 return <>{unifiedGriotteEnabled()&&<GriotteModeStrip gameId={id} mode="consulter"/>}<SafeGriotteOwner gameId={id} modes={modes} learningAvailable={!!await getSafeBaseLearning(owner,id)}/></>;
}
