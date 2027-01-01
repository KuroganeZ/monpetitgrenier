import {auth} from "@/auth";
import {safeProjection} from "@/server/griotte-safe-projection";
import {safeStore} from "@/server/griotte-safe-store";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const response=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
const denied={status:"blocked"};
export async function POST(request:Request){
 // Feature is off by default. Existing raw guide surfaces are NOT secured by
 // merely enabling this new route. Do not enable until full integration audit.
 if(process.env.MPG_GRIOTTE_SAFE_PROJECTION!=="1")return response(denied,404);
 const principal=(await auth())?.user?.id;if(!principal)return response(denied,401);
 try{
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body||
     Number(request.headers.get("content-length")??0)>2048)return response(denied,400);
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let total=0;
  try{
   while(true){const x=await reader.read();if(x.done)break;total+=x.value.length;if(total>2048){await reader.cancel();return response(denied,400);}chunks.push(x.value);}
  }finally{reader.releaseLock();}
  const raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));
  const result=await safeProjection(safeStore,principal,raw);
  return response(result,result.status==="ok"?200:403);
 }catch{return response(denied,400);}
}
