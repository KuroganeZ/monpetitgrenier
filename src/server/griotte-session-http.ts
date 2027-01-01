import "server-only";
import {auth} from "@/auth";
import {safeSessionsEnabled} from "./griotte-safe-authority";
import {z} from "zod";
export const sessionId=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/);
export const response=(body:unknown,status:number)=>Response.json(body,{status,headers:{
 "Cache-Control":"private, no-store, max-age=0","Vary":"Cookie, Origin","X-Content-Type-Options":"nosniff"
}});
export const denied={status:"blocked"};
export async function sessionPrincipal(){
 if(!safeSessionsEnabled())return {error:response(denied,404)} as const;
 const who=(await auth())?.user?.id;
 if(!who)return {error:response(denied,401)} as const;
 return {who} as const;
}
// AUTH_URL must describe the canonical browser origin in the real deployment.
// Fail closed when absent/invalid. Never trust a client-supplied Host header.
export function sameOrigin(request:Request){
 try{
  const configured=new URL(process.env.AUTH_URL??"");
  if(!["https:","http:"].includes(configured.protocol)||configured.username||configured.password)return false;
  return request.headers.get("origin")===configured.origin&&request.headers.get("sec-fetch-site")!=="cross-site";
 }catch{return false;}
}
export async function readSessionJson(request:Request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!request.body||
    Number(request.headers.get("content-length")??0)>2048)throw Error("bad body");
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const x=await reader.read();if(x.done)break;total+=x.value.length;if(total>2048){await reader.cancel();throw Error("large body");}chunks.push(x.value);}}
 finally{reader.releaseLock();}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));
}
