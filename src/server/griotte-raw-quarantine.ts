import "server-only";
import {db} from "@/lib/db";
import type {Prisma} from "@prisma/client";

// Private candidate only. Explicit opt-in; no live deployment authorized.
// This is a conservative family quarantine, not a spoiler classifier.
export const rawQuarantineEnabled=()=>process.env.MPG_GRIOTTE_RAW_QUARANTINE==="1";
const familyName=(value:unknown)=>{
 if(typeof value!=="string")return false;
 const name=value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/&/g," et ").replace(/[^a-z0-9]+/g," ").trim();
 return /^arcs(?:$| )/.test(name)||["heros et savoirs","heros et savoir","leaders and lore","leaders lore","les confins devastes","confins devastes","the blighted reach","blighted reach"].includes(name);
};
const asObject=(x:unknown):Record<string,unknown>|null=>x!==null&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:null;
export function isArcsRawGuide(content:unknown):boolean{
 const guide=asObject(content),jeu=asObject(guide?.jeu);
 return !!jeu&&(familyName(jeu.id)||familyName(jeu.nom));
}
export function quarantinedRawContent(content:unknown):boolean{return rawQuarantineEnabled()&&isArcsRawGuide(content);}
// Identify the entire known Arcs family, including attached extensions and
// imported guide identity when metadata was not linked correctly. Never rely
// on a user-supplied mode, URL, cookie or client "spoiler" flag.
type RawFamilyNode={bggId:number|null;name:string;slug:string;rulesGuide?:{content:unknown}|null};
export function rawRulesFamilyRowProtected(row:(RawFamilyNode&{parentGame?:RawFamilyNode|null})|null):boolean{
 if(!row)return true;
 return row.bggId===359871||familyName(row.name)||familyName(row.slug)||row.parentGame?.bggId===359871||familyName(row.parentGame?.name)||familyName(row.parentGame?.slug)||
   isArcsRawGuide(row.rulesGuide?.content)||isArcsRawGuide(row.parentGame?.rulesGuide?.content);
}
export async function rawRulesFamilyProtected(gameId:string,client:Prisma.TransactionClient=db):Promise<boolean>{
 try{
  const row=await client.game.findUnique({where:{id:gameId},select:{id:true,bggId:true,name:true,slug:true,parentGame:{select:{bggId:true,name:true,slug:true,rulesGuide:{select:{content:true}}}},rulesGuide:{select:{content:true}}}});
  return rawRulesFamilyRowProtected(row);
 }catch{return true;} // failure is never a cache permission
}
export async function rawRulesQuarantined(gameId:string,client:Prisma.TransactionClient=db):Promise<boolean>{
 return rawQuarantineEnabled()&&await rawRulesFamilyProtected(gameId,client);
}
// MCP write audit results are durable. An old replay can carry a full guide
// even if the current game record or input has changed. Check both snapshots.
export function quarantinedGuideReplay(result:unknown):boolean{
 if(!rawQuarantineEnabled())return false;
 const r=asObject(result);
 return isArcsRawGuide(asObject(r?.before)?.content)||isArcsRawGuide(asObject(r?.after)?.content);
}
export const RAW_RULES_NOTICE="Les règles sont conservées, mais leur consultation est temporairement protégée pour éviter les révélations.";
