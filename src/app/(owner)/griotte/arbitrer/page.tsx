import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { arbiterEnabled, pilotGames, readArbiter } from "@/server/griotte-arbiter";
import { getLiveParty, listLiveParties } from "@/server/griotte-party";
import { Arbiter } from "./arbiter";
import { unifiedGriotteEnabled } from "@/lib/griotte/unified-navigation";
export default async function ArbiterPage({searchParams}:{searchParams:Promise<{case?:string;party?:string;jeu?:string|string[]}>}) {
  if (!arbiterEnabled()) notFound();
  const ownerId=(await auth())?.user?.id;
  if (!ownerId) redirect("/login");
  const games=await pilotGames(ownerId);
  const sp=await searchParams;
  const saved=sp.case?await readArbiter(ownerId,sp.case):null;
  if(sp.case&&!saved?.ok)notFound();
  if(sp.party&&saved?.ok&&saved.view.binding?.partyId!==sp.party)notFound();
  const partyId=saved?.ok?saved.view.binding?.partyId:sp.party;
  const party=partyId?await getLiveParty(ownerId,partyId):null;
  if(partyId&&!party)notFound();
  const selected=typeof sp.jeu==="string"?games.find(g=>g.id===sp.jeu):undefined;
  if(sp.jeu&&(!selected||(party&&party.gameId!==selected.id)||(saved?.ok&&saved.view.gameId!==selected.id)))notFound();
  const parties=party?[]:await listLiveParties(ownerId);
  const unified=unifiedGriotteEnabled();
  return <Arbiter key={saved?.ok?saved.view.id:party?.id??"home"} games={games} selectedGameId={selected?.id} unified={unified} party={party} parties={parties} initialId={saved?.ok?saved.view.id:null} initialView={saved?.ok?saved.view:null}/>;
}
