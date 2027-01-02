import "server-only";
import path from "node:path";
import {constants} from "node:fs";
import {open,link,rm} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {assertPrivateRecoveryNonce} from "@/lib/griotte/r54-recovery";
import {r53Directory,r53Read,r53WriteJson,r53Json} from "./catalogue-production-files";

const immutableNames=new Set(["plan.json","committed.json","install.consumed.json","rollback.intent.json","rolled-back.json","recovery-before-verified.json"]);
async function syncDirectory(run:string){const fd=await open(run,constants.O_RDONLY|constants.O_DIRECTORY);try{await fd.sync();}finally{await fd.close();}}
/** Immutable JSON publication. A crash before exclusive link leaves only an
 * unreferenced temp file; after link the final marker contains fsynced bytes.
 * Never overwrite or unlink a final marker. Exact retry may re-read it. */
export async function publishPrivateReceipt(run:string,file:string,value:unknown,idempotent=false){
 await r53Directory(run,true);
 if(!immutableNames.has(file))throw Error("Invalid immutable recovery marker name.");
 const temp=".receipt-"+randomUUID()+".tmp";
 await r53WriteJson(run,temp,value);
 const source=path.join(run,temp),target=path.join(run,file);
 try{
  try{await link(source,target);await syncDirectory(run);}
  catch(e){
   if((e as NodeJS.ErrnoException).code!=="EEXIST"||!idempotent)throw e;
   const previous=r53Json(await r53Read(run,file,64*1024*1024));
   if(canonicalGuideSha(previous)!==canonicalGuideSha(value))throw Error("Private recovery receipt conflicts.");
  }
 }finally{await rm(source);await syncDirectory(run);}
}
/** Exclusive intent recorded AFTER the transaction checked exact live state.
 * Exact retry is safe if a crash left the live state unchanged. */
export async function recordPrivateRollbackIntent(run:string,nonce:string,nonceSha:string,planSha:string,afterSha:string){
 assertPrivateRecoveryNonce(nonce,nonceSha);
 await publishPrivateReceipt(run,"rollback.intent.json",{format:"r54-rollback-intent-v1",nonceSha,planSha,afterSha},true);
}
export async function writeIdempotentPrivateReceipt(run:string,file:string,value:unknown){
 await publishPrivateReceipt(run,file,value,true);
}
