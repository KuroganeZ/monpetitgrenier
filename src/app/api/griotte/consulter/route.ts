import { auth } from "@/auth";
import { consultation, consultationEnabled } from "@/server/griotte-consultation";
import { consultationRequestSchema } from "@/lib/validation/griotte-consultation";
export const dynamic = "force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie"}});
export async function POST(request:Request){
 if(!consultationEnabled())return reply({status:"blocked"},404);
 const ownerId=(await auth())?.user?.id;
 if(!ownerId)return reply({status:"blocked"},401);
 try{
  // Reject non-JSON and large payloads; no writes or anonymous read.
  if(!request.headers.get("content-type")?.startsWith("application/json"))return reply({status:"blocked"},400);
  const length=Number(request.headers.get("content-length")??0);
  if(length>4096)return reply({status:"blocked"},400);
  if(!request.body)return reply({status:"blocked"},400);
  const reader=request.body.getReader();
  const chunks:Uint8Array[]=[];let total=0;
  try{
   while(true){
    const chunk=await reader.read();if(chunk.done)break;
    total+=chunk.value.byteLength;
    if(total>4096){await reader.cancel();return reply({status:"blocked"},400);}
    chunks.push(chunk.value);
   }
  }finally{reader.releaseLock();}
  const text=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
  const parsed=consultationRequestSchema.safeParse(JSON.parse(text));
  if(!parsed.success)return reply({status:"blocked"},400);
  const result=await consultation(ownerId,parsed.data);
  return reply(result,result.status==="changed"?409:result.status==="blocked"||result.status==="withheld"?403:200);
 }catch{return reply({status:"blocked"},400);}
}
