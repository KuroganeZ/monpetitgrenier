"use server";
import {auth} from "@/auth";
import {registerLiveParty,abandonLiveParty,abandonLiveDraft} from "@/server/griotte-party";
const denied={ok:false as const,error:"Partie d’arbitrage indisponible."};
export async function registerGriotteParty(raw:unknown){
  const id=(await auth())?.user?.id;
  return id?registerLiveParty(id,raw):denied;
}
export async function abandonGriotteParty(partyId:unknown){
  const id=(await auth())?.user?.id;
  return id?abandonLiveParty(id,partyId):denied;
}

export async function abandonDraft(raw:unknown){
  const id=(await auth())?.user?.id;
  return id?abandonLiveDraft(id,raw):denied;
}
