"use server";
import { auth } from "@/auth";
import { startArbiter, readArbiter, commandArbiter, arbiterEnabled } from "@/server/griotte-arbiter";
const denied = {ok:false as const,error:"Arbitrage indisponible."};
export async function startCase(raw:unknown) {
  if(!arbiterEnabled()) return denied;
  const id=(await auth())?.user?.id;
  return id ? startArbiter(id,raw) : denied;
}
export async function readCase(id:unknown) {
  if(!arbiterEnabled()) return denied;
  const ownerId=(await auth())?.user?.id;
  return ownerId ? readArbiter(ownerId,id) : denied;
}
export async function commandCase(raw:unknown) {
  if(!arbiterEnabled()) return denied;
  const id=(await auth())?.user?.id;
  return id ? commandArbiter(id,raw) : denied;
}
