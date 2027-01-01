import {getSafeBaseLearning} from "@/server/griotte-safe-store";
import {denied,response,sessionId,sessionPrincipal} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const principal=await sessionPrincipal();if(principal.error)return principal.error;
 const {id}=await params;
 if(!sessionId.safeParse(id).success||new URL(request.url).searchParams.size)return response(denied,400);
 const learning=await getSafeBaseLearning(principal.who,id);
 return learning?response(learning,200):response(denied,403);
}
