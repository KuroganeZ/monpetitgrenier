import {getSafeSessionSummary} from "@/server/griotte-safe-store";
import {denied,response,sessionId,sessionPrincipal} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const p=await sessionPrincipal();if(p.error)return p.error;
 const {id}=await params;
 if(!sessionId.safeParse(id).success||new URL(request.url).searchParams.size)return response(denied,400);
 const summary=await getSafeSessionSummary(p.who,id);
 return summary?response({status:"ok",session:summary},200):response(denied,403);
}
