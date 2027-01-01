import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import {canonicalGuideSha,stableJson} from "@/lib/griotte/consultation-pin";
import {parseSafeAuthority,type SafeAuthority} from "./griotte-safe-projection";
const hex=/^[a-f0-9]{64}$/;
export function safeSessionsEnabled(){
 return process.env.MPG_GRIOTTE_SAFE_PROJECTION==="1"&&process.env.MPG_GRIOTTE_RAW_QUARANTINE==="1"&&!!proofKey();
}
function proofKey(){
 const k=process.env.MPG_GRIOTTE_SAFE_SESSION_KEY;
 return k&&hex.test(k)&&k!== "0".repeat(64)?Buffer.from(k,"hex"):null;
}
// Exactly the deployment allowlist. No previous single-session pin fallback.
export function editorialAllowed(digest:string){
 try{
  const pins:unknown=JSON.parse(process.env.MPG_GRIOTTE_SAFE_AUTHORITY_SHAS??"null");
  return Array.isArray(pins)&&pins.length>0&&pins.length<=64&&pins.every(x=>typeof x==="string"&&hex.test(x))&&new Set(pins).size===pins.length&&pins.includes(digest);
 }catch{return false;}
}
export function editorialAuthority(raw:unknown):SafeAuthority|null{
 const a=parseSafeAuthority(raw);if(!a)return null;
 const editorial={...a}; delete editorial.campaignRegistrationSha;
 if(editorial.edition!=="arcs-vf-2024-base"&&editorial.edition!=="arcs-vf-campaign-2024")return null;
 return editorial;
}
const record=(x:unknown)=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:null;
function mac(domain:string,value:unknown){
 const key=proofKey();return key?createHmac("sha256",key).update(domain+"\0"+JSON.stringify(stableJson(value))).digest("hex"):null;
}
function equal(a:unknown,b:unknown){return typeof a==="string"&&typeof b==="string"&&hex.test(a)&&hex.test(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
export type SignedSession={id:string;ownerId:string;gameId:string;revision:number;active:boolean;state:unknown;authority:unknown;pack:unknown;editorialSha:string|null;registrationProof:string|null;stateProof:string|null};
function registration(row:SignedSession){
 const state=record(row.state),a=parseSafeAuthority(row.authority);if(!state||!a)return null;
 const audience=state.mode==="campagne"?state.initialAudience:state.audience;
 // Owner-only first release. No client-supplied membership or invitation.
 if(!Array.isArray(audience)||audience.length!==1||audience[0]!==row.ownerId)return null;
 if(state.id!==row.id||state.owner!==row.ownerId||state.gameId!==row.gameId||a.owner!==row.ownerId||a.gameId!==row.gameId||
   state.edition!==a.edition||state.authoritySha!==canonicalGuideSha(a)||!row.editorialSha)return null;
 return {id:row.id,owner:row.ownerId,gameId:row.gameId,edition:a.edition,mode:state.mode,players:state.players,initialAudience:audience,guideRevision:state.guideRevision,editorialSha:row.editorialSha,authoritySha:state.authoritySha};
}
export function signRegistration(row:SignedSession){const r=registration(row);return r?mac("mpg-griotte-registration-v1",r):null;}
export function signState(row:SignedSession){
 if(!row.registrationProof||!row.editorialSha)return null;
 return mac("mpg-griotte-state-v1",{id:row.id,ownerId:row.ownerId,gameId:row.gameId,revision:row.revision,active:row.active,state:row.state,authority:row.authority,packSha:canonicalGuideSha(row.pack),editorialSha:row.editorialSha,registrationProof:row.registrationProof});
}
export function sessionProofValid(row:SignedSession){
 const a=parseSafeAuthority(row.authority),editorial=editorialAuthority(row.authority),state=record(row.state);
 if(!safeSessionsEnabled()||!a||!editorial||!state||!row.editorialSha||canonicalGuideSha(editorial)!==row.editorialSha||
   !editorialAllowed(row.editorialSha)||canonicalGuideSha(row.pack)!==a.packSha||
   state.revision!==row.revision||state.active!==row.active||
   (state.mode==="campagne")!==(a.edition==="arcs-vf-campaign-2024")||
   (a.edition==="arcs-vf-campaign-2024")!==!!a.campaignRegistrationSha)return false;
 return equal(row.registrationProof,signRegistration(row))&&equal(row.stateProof,signState(row));
}
