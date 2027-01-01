import "server-only";
import {createCipheriv,createDecipheriv,randomBytes,createHmac} from "node:crypto";
import {z} from "zod";
import {safeSessionsEnabled} from "./griotte-safe-authority";
const marker=z.strictObject({createdAt:z.string().datetime({precision:3}),id:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/)});
const aad=(owner:string,game:string)=>Buffer.from(JSON.stringify(["mpg-griotte-session-page-v1",owner,game]));
function key(){
 if(!safeSessionsEnabled())return null;
 return createHmac("sha256",Buffer.from(process.env.MPG_GRIOTTE_SAFE_SESSION_KEY!,"hex")).update("mpg-griotte-session-page-v1").digest();
}
// Opaque authenticated encryption, scoped to owner and game. A cursor is
// only a position in the order, never permission to read that row.
export function encodeSafeCursor(owner:string,game:string,value:{createdAt:Date;id:string}){
 const k=key();if(!k)return null;
 const parsed=marker.safeParse({createdAt:value.createdAt.toISOString(),id:value.id});if(!parsed.success)return null;
 const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",k,iv);cipher.setAAD(aad(owner,game));
 return Buffer.concat([iv,cipher.update(JSON.stringify(parsed.data),"utf8"),cipher.final(),cipher.getAuthTag()]).toString("base64url");
}
export function decodeSafeCursor(owner:string,game:string,value:string){
 try{
  const k=key();if(!k||value.length<50||value.length>300||!/^[A-Za-z0-9_-]+$/.test(value))return null;
  const bytes=Buffer.from(value,"base64url");if(bytes.toString("base64url")!==value||bytes.length<29)return null;
  const decipher=createDecipheriv("aes-256-gcm",k,bytes.subarray(0,12));decipher.setAAD(aad(owner,game));decipher.setAuthTag(bytes.subarray(-16));
  const parsed=marker.safeParse(JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]).toString("utf8")));
  if(!parsed.success)return null;
  const createdAt=new Date(parsed.data.createdAt);if(createdAt.toISOString()!==parsed.data.createdAt)return null;
  return {createdAt,id:parsed.data.id};
 }catch{return null;}
}
