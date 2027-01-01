import {z} from "zod";
import {getSafeSessionSummary,changeSafeCampaignComponent} from "@/server/griotte-safe-store";
import {denied,response,readSessionJson,sameOrigin,sessionId,sessionPrincipal} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const input=z.strictObject({revision:z.number().int().min(1).max(2147483646),confirmation:z.literal("observed-at-table"),kind:z.enum(["confirm-component","revoke-component"]),label:z.string().min(1).max(100)});
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const p=await sessionPrincipal();if(p.error)return p.error;
 if(!sameOrigin(request))return response(denied,403);
 const {id}=await params;
 if(!sessionId.safeParse(id).success||new URL(request.url).searchParams.size)return response(denied,400);
 try{
  const parsed=input.safeParse(await readSessionJson(request));if(!parsed.success)return response(denied,400);
  const {revision,kind,label}=parsed.data,s=await getSafeSessionSummary(p.who,id);
  if(!s||s.mode!=="campagne"||!s.componentObservation)return response(denied,403);
  if(s.revision!==revision)return response({status:"conflict"},409);
  if(!await changeSafeCampaignComponent(p.who,id,revision,kind,label)){
   const current=await getSafeSessionSummary(p.who,id);
   // All unknown, unavailable, duplicate, or incompatible labels are opaque.
   return current&&current.revision!==revision?response({status:"conflict"},409):response(denied,403);
  }
  return response({status:"ok",revision:revision+1},200);
 }catch{return response(denied,400);}
}
