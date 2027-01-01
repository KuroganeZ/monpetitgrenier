import {z} from "zod";
import {createSafeSession,listSafeSessions} from "@/server/griotte-safe-store";
import {denied,readSessionJson,response,sameOrigin,sessionId,sessionPrincipal} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const input=z.strictObject({gameId:sessionId,mode:z.enum(["standard","heros-savoirs","campagne"]),players:z.union([z.literal(2),z.literal(3),z.literal(4)])});
export async function GET(request:Request){
 const p=await sessionPrincipal();if(p.error)return p.error;
 const params=new URL(request.url).searchParams;
 if(!sessionId.safeParse(params.get("gameId")).success||params.getAll("gameId").length!==1||params.getAll("cursor").length>1||[...params.keys()].some(k=>k!=="gameId"&&k!=="cursor")||(params.has("cursor")&&!/^[A-Za-z0-9_-]{50,300}$/.test(params.get("cursor")??"")))return response(denied,400);
 const rows=await listSafeSessions(p.who,params.get("gameId")!,params.get("cursor")??undefined);
 return rows?response({status:"ok",...rows},200):response(denied,403);
}
export async function POST(request:Request){
 const p=await sessionPrincipal();if(p.error)return p.error;
 if(!sameOrigin(request))return response(denied,403);
 if(new URL(request.url).searchParams.size)return response(denied,400);
 try{
  const parsed=input.safeParse(await readSessionJson(request));
  if(!parsed.success)return response(denied,400);
  const created=await createSafeSession(p.who,parsed.data);
  return created?response({status:"ok",...created},201):response(denied,403);
 }catch{return response(denied,400);}
}
