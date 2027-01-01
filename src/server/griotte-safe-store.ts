import "server-only";
import {randomUUID} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {approveSafeLearning,type SafeLearningManifest} from "./griotte-safe-learning-policy";
import {z} from "zod";
import type {Prisma} from "@prisma/client";
import {db} from "@/lib/db";
import {rawGuideRevision,canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {authorizeArcsSafePack} from "./griotte-arcs-scope";
import {rulesGuideImportSchema} from "@/lib/validation/rules-guide";
import {verifyRulebookForConsultation} from "./rulebooks";
import {parseSafeAuthority,verifyExactSafeSources,type SafeAuthority,type SafeStore} from "./griotte-safe-projection";
import {approveCampaignPack,validateCampaignProgress,prepareCampaignTransition,campaignRegistrationSha,observedComponentByLabel} from "./griotte-campaign-policy";
import {editorialAllowed,editorialAuthority,safeSessionsEnabled,sessionProofValid,signRegistration,signState,type SignedSession} from "./griotte-safe-authority";
import {validHsObservation,normalizedPrintedLabel,type HsEvent} from "./griotte-hs-observation";
import {encodeSafeCursor,decodeSafeCursor} from "./griotte-safe-cursor";
const id=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/);
const startSchema=z.strictObject({gameId:id,mode:z.enum(["standard","heros-savoirs","campagne"]),players:z.union([z.literal(2),z.literal(3),z.literal(4)])});
const json=(value:unknown)=>value as Prisma.InputJsonValue;
const modeEnabled=(mode:string)=>safeSessionsEnabled()&&(mode!=="campagne"||process.env.MPG_GRIOTTE_SAFE_CAMPAIGN==="1");
async function eligibleGame(client:Prisma.TransactionClient,gameId:string){
 const g=await client.game.findUnique({where:{id:gameId},select:{bggId:true,parentGameId:true,partedAt:true}});
 return !!g&&g.bggId===359871&&g.parentGameId===null&&g.partedAt===null;
}
async function resolveGuide(client:Prisma.TransactionClient,gameId:string){
 return client.rulesGuide.findUnique({where:{gameId},select:{content:true,updatedAt:true}});
}
function packSources(authority:SafeAuthority,pack:unknown,guide:unknown){
 if(canonicalGuideSha(guide)!==authority.guideSha)return null;
 if(authority.edition==="arcs-vf-campaign-2024")return approveCampaignPack(pack,authority)?.sources??null;
 const parsed=rulesGuideImportSchema.safeParse(guide);
 return parsed.success?authorizeArcsSafePack(pack,authority,parsed.data)?.pack.sources??null:null;
}
async function validEditorial(authority:SafeAuthority,pack:unknown,guide:unknown){
 const sources=packSources(authority,pack,guide);
 return !!sources&&await verifyExactSafeSources(safeStore,authority,sources);
}
async function registryMatches(client:Prisma.TransactionClient,row:SignedSession){
 if(!sessionProofValid(row))return false;
 const a=editorialAuthority(row.authority);
 if(!a||!row.editorialSha)return false;
 const record=await client.griotteSafeAuthority.findUnique({where:{digest:row.editorialSha}});
 return !!record&&record.ownerId===row.ownerId&&record.gameId===row.gameId&&record.edition===a.edition&&
   canonicalGuideSha(record.authority)===row.editorialSha&&canonicalGuideSha(record.pack)===a.packSha;
}
const rowState=(row:SignedSession)=>row.state as Record<string,unknown>;
export const safeStore:SafeStore={
 async load(principal,session){
   if(!safeSessionsEnabled())return null;
   try{return await db.$transaction(async tx=>{
     const row=await tx.griotteSafeSession.findUnique({where:{id:session}});
     if(!row||!row.active||!await registryMatches(tx,row))return null;
     const s=rowState(row);
     if(s.mode!=="campagne"&&!validHsObservation(s as Parameters<typeof validHsObservation>[0]))return null;
     if(!modeEnabled(String(s.mode))||!Array.isArray(s.audience)||!s.audience.includes(principal))return null;
     if(!await tx.user.findUnique({where:{id:principal},select:{id:true}})||!await eligibleGame(tx,row.gameId))return null;
     const guide=await resolveGuide(tx,row.gameId);
     if(!guide||rawGuideRevision(guide)!==s.guideRevision||canonicalGuideSha(guide.content)!==parseSafeAuthority(row.authority)?.guideSha)return null;
     return {state:row.state,authority:row.authority,pack:row.pack,guide:guide.content,guideRevision:rawGuideRevision(guide)};
   },{isolationLevel:"RepeatableRead"});}catch{return null;}
 },
 async verifySource(gameId,source){return !!await verifyRulebookForConsultation(gameId,source.rulebookId,source.sha256,source.bytes);}
};

// Private operator workflow, no HTTP surface. Configuration must independently
// pin the exact editorial authority (no dynamically supplied session fields).
export async function installSafeEditorial(raw:unknown,pack:unknown):Promise<boolean>{
 try{
  if(process.env.MPG_GRIOTTE_SAFE_OPERATOR_INSTALL!=="1"||!safeSessionsEnabled())return false;
  const a=parseSafeAuthority(raw);
  if(!a||a.campaignRegistrationSha||!editorialAllowed(canonicalGuideSha(a)))return false;
  const digest=canonicalGuideSha(a),guide=await resolveGuide(db,a.gameId);
  if(!guide||!await eligibleGame(db,a.gameId)||!await validEditorial(a,pack,guide.content))return false;
  return await db.$transaction(async tx=>{
    const current=await resolveGuide(tx,a.gameId);
    if(!current||rawGuideRevision(current)!==rawGuideRevision(guide)||!await eligibleGame(tx,a.gameId)||
      !await tx.user.findUnique({where:{id:a.owner},select:{id:true}})||!editorialAllowed(digest)||!safeSessionsEnabled())return false;
    const existing=await tx.griotteSafeAuthority.findUnique({where:{digest}});
    if(existing)return existing.ownerId===a.owner&&existing.gameId===a.gameId&&existing.edition===a.edition&&canonicalGuideSha(existing.authority)===digest&&canonicalGuideSha(existing.pack)===a.packSha;
    await tx.griotteSafeAuthority.create({data:{digest,ownerId:a.owner,gameId:a.gameId,edition:a.edition,authority:json(a),pack:json(pack)}});
    return true;
  },{isolationLevel:"Serializable"});
 }catch{return false;}
}

type SafeMode="standard"|"heros-savoirs"|"campagne";
async function resolveEditorialForMode(ownerId:string,gameId:string,mode:SafeMode){
 if(!id.safeParse(ownerId).success||!id.safeParse(gameId).success||!modeEnabled(mode))return null;
 const edition=mode==="campagne"?"arcs-vf-campaign-2024":"arcs-vf-2024-base";
 const candidates=(await db.griotteSafeAuthority.findMany({where:{ownerId,gameId,edition}})).filter(r=>editorialAllowed(r.digest));
 if(candidates.length!==1)return null;
 const entry=candidates[0],a=parseSafeAuthority(entry.authority),guide=await resolveGuide(db,gameId);
 if(!a||a.campaignRegistrationSha||a.owner!==ownerId||a.gameId!==gameId||a.edition!==edition||canonicalGuideSha(a)!==entry.digest||
    !guide||!await eligibleGame(db,gameId)||!await db.user.findUnique({where:{id:ownerId},select:{id:true}})||!await validEditorial(a,entry.pack,guide.content))return null;
 return {entry,a,guide,edition};
}
// A separate exact, owner-specific pin for the base illustrated journey.
// Never return the raw guide, full registry or private manifest to a client.
export async function resolveSafeBaseLearning(ownerId:string,gameId:string):Promise<SafeLearningManifest|null>{
 try{
  if(!safeSessionsEnabled())return null;
  const file=process.env.MPG_GRIOTTE_SAFE_LEARNING_FILE,pin=process.env.MPG_GRIOTTE_SAFE_LEARNING_SHA;
  if(!file||!pin||!/^([a-f0-9]{64})$/.test(pin))return null;
  const q=await resolveEditorialForMode(ownerId,gameId,"standard");
  if(!q)return null;
  const rawGuide=rulesGuideImportSchema.safeParse(q.guide.content);
  if(!rawGuide.success||!rawGuide.data.apprentissageV1)return null;
  const stat=await lstat(file);
  if(!stat.isFile()||stat.size<1||stat.size>4*1024*1024)return null;
  const bytes=await readFile(file);
  if(bytes.length!==stat.size||bytes.length>4*1024*1024)return null;
  const original=(q.guide.content as {apprentissageV1?:unknown}).apprentissageV1;
  const m=approveSafeLearning(JSON.parse(bytes.toString("utf8")),pin,q.a,original);
  if(!m)return null;
  return await db.$transaction(async tx=>{
   if(!safeSessionsEnabled()||process.env.MPG_GRIOTTE_SAFE_LEARNING_SHA!==pin||
     process.env.MPG_GRIOTTE_SAFE_LEARNING_FILE!==file||!await eligibleGame(tx,gameId)||
     !await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
   const candidates=(await tx.griotteSafeAuthority.findMany({where:{ownerId,gameId,edition:q.edition}})).filter(r=>editorialAllowed(r.digest));
   if(candidates.length!==1||candidates[0].digest!==q.entry.digest||
      canonicalGuideSha(candidates[0].authority)!==q.entry.digest||canonicalGuideSha(candidates[0].pack)!==q.a.packSha)return null;
   const latest=await resolveGuide(tx,gameId);
   if(!latest||rawGuideRevision(latest)!==rawGuideRevision(q.guide)||canonicalGuideSha(latest.content)!==q.a.guideSha)return null;
   return m;
  },{isolationLevel:"RepeatableRead"});
 }catch{return null;}
}
export async function getSafeBaseLearning(ownerId:string,gameId:string){
 const resolved=await resolveSafeBaseLearning(ownerId,gameId);
 return resolved?{pack:resolved.pack}:null;
}
// Availability is not authority for a mutation; createSafeSession resolves it
// again, and rechecks the guide/registry in its serializable write transaction.
export async function getSafeSessionModes(ownerId:string,gameId:string):Promise<SafeMode[]>{
 try{
  const result:SafeMode[]=[];
  if(await resolveEditorialForMode(ownerId,gameId,"standard"))result.push("standard","heros-savoirs");
  if(await resolveEditorialForMode(ownerId,gameId,"campagne"))result.push("campagne");
  return result;
 }catch{return [];}
}

// No caller-supplied digest, source, reveal, act, participant, revision, or
// authority is accepted. Owner must come from authenticated server identity.
export async function createSafeSession(ownerId:string,input:unknown):Promise<{session:string;revision:1}|null>{
 const parsed=startSchema.safeParse(input);
 if(!id.safeParse(ownerId).success||!parsed.success||!modeEnabled(parsed.data.mode))return null;
 try{
  const {gameId,mode,players}=parsed.data;
  const approved=await resolveEditorialForMode(ownerId,gameId,mode);
  if(!approved)return null;
  const {entry,a,guide,edition}=approved;
  const session=randomUUID(),guideRevision=rawGuideRevision(guide);
  const immutable={id:session,gameId,owner:ownerId,edition,mode,players,guideRevision};
  const initialAudience=[ownerId];
  const authority=mode==="campagne"?{...a,campaignRegistrationSha:campaignRegistrationSha({...immutable,edition:"arcs-vf-campaign-2024",initialAudience})}:a;
  const state={...immutable,authoritySha:canonicalGuideSha(authority),active:true,revision:1,act:1,phase:"setup",audience:initialAudience,revealed:[],
    ...(mode==="heros-savoirs"?{hsEvents:[]}:{}),
    ...(mode==="campagne"?{initialAudience,events:[],...(approveCampaignPack(entry.pack,a)?.format==="campaign-qualification-v2"?{observedComponents:[]}:{} )}:{} )};
  const row:SignedSession={id:session,ownerId,gameId,revision:1,active:true,state,authority,pack:entry.pack,editorialSha:entry.digest,registrationProof:null,stateProof:null};
  row.registrationProof=signRegistration(row);row.stateProof=signState(row);
  if(!sessionProofValid(row))return null;
  return await db.$transaction(async tx=>{
    if(!modeEnabled(mode)||!await registryMatches(tx,row)||!await eligibleGame(tx,gameId)||!await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
    const current=await resolveGuide(tx,gameId);
    if(!current||rawGuideRevision(current)!==guideRevision||canonicalGuideSha(current.content)!==a.guideSha)return null;
    await tx.griotteSafeSession.create({data:{...row,state:json(row.state),authority:json(row.authority),pack:json(row.pack)}});
    return {session,revision:1 as const};
  },{isolationLevel:"Serializable"});
 }catch{return null;}
}
async function updateSignedState(ownerId:string,session:string,expectedRevision:number,snapshot:NonNullable<Awaited<ReturnType<SafeStore["load"]>>>,next:Record<string,unknown>):Promise<boolean>{
 try{return await db.$transaction(async tx=>{
  const row=await tx.griotteSafeSession.findFirst({where:{id:session,ownerId,active:true,revision:expectedRevision}});
  if(!row||!await registryMatches(tx,row)||!modeEnabled(String(rowState(row).mode))||!await eligibleGame(tx,row.gameId)||
    canonicalGuideSha(row.authority)!==canonicalGuideSha(snapshot.authority)||canonicalGuideSha(row.pack)!==canonicalGuideSha(snapshot.pack)||canonicalGuideSha(row.state)!==canonicalGuideSha(snapshot.state))return false;
  const guide=await resolveGuide(tx,row.gameId);
  if(!guide||rawGuideRevision(guide)!==snapshot.guideRevision||canonicalGuideSha(guide.content)!==parseSafeAuthority(row.authority)?.guideSha)return false;
  if(next.revision!==expectedRevision+1||typeof next.active!=="boolean"||(next.mode!=="campagne"&&!validHsObservation(next as Parameters<typeof validHsObservation>[0])))return false;
  const updatedRow={...row,state:next,revision:expectedRevision+1,active:next.active};
  updatedRow.stateProof=signState(updatedRow);
  if(!sessionProofValid(updatedRow))return false;
  // Also bind the compare-and-swap to the previous HMAC.
  const updated=await tx.griotteSafeSession.updateMany({where:{id:session,ownerId,active:true,revision:expectedRevision,stateProof:row.stateProof,registrationProof:row.registrationProof,editorialSha:row.editorialSha},data:{revision:updatedRow.revision,active:updatedRow.active,state:json(next),stateProof:updatedRow.stateProof}});
  return updated.count===1;
 },{isolationLevel:"Serializable"});}catch{return false;}
}
export async function closeSafeSession(ownerId:string,session:string,expectedRevision:number):Promise<boolean>{
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=2147483647)return false;
 const snapshot=await safeStore.load(ownerId,session);if(!snapshot)return false;
 const state=snapshot.state as Record<string,unknown>;
 if(state.mode==="campagne"||state.owner!==ownerId||state.revision!==expectedRevision)return false;
 const events=state.mode==="heros-savoirs"?{hsEvents:[...(state.hsEvents as HsEvent[]??[]),{kind:"close",actor:ownerId,revision:expectedRevision+1,confirmation:"observed-at-table"}]}:{};
 return updateSignedState(ownerId,session,expectedRevision,snapshot,{...state,...events,active:false,phase:"closed",revealed:[],revision:expectedRevision+1});
}
// Only an exact printed title from the approved H&S guide may be confirmed.
// This is an owner attestation, not automatic physical card recognition.
export async function changeSafeHsCard(ownerId:string,session:string,expectedRevision:number,kind:"confirm-card"|"revoke-card",label:unknown):Promise<boolean>{
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1||expectedRevision>=2147483647||!["confirm-card","revoke-card"].includes(kind))return false;
 try{
  const snapshot=await safeStore.load(ownerId,session);if(!snapshot)return false;
  const a=parseSafeAuthority(snapshot.authority),s=snapshot.state as Parameters<typeof validHsObservation>[0]&Record<string,unknown>;
  if(!a||a.edition!=="arcs-vf-2024-base"||a.owner!==ownerId||s.owner!==ownerId||s.mode!=="heros-savoirs"||s.revision!==expectedRevision||!validHsObservation(s))return false;
  const g=rulesGuideImportSchema.safeParse(snapshot.guide);
  if(!g.success||!authorizeArcsSafePack(snapshot.pack,a,g.data)?.pack.cards.some(c=>c.id==="mystique"))return false;
  const printed=g.data.fiches.find(f=>f.id==="mystique")?.titre;
  if(!printed||normalizedPrintedLabel(label)!==normalizedPrintedLabel(printed))return false;
  const prior=(s.hsEvents??[]) as HsEvent[],visible=(s.revealed as unknown[]).length===1;
  if((kind==="confirm-card")===visible||prior.length>=255)return false;
  const next={...s,revision:expectedRevision+1,revealed:kind==="confirm-card"?[{card:"mystique",act:1}]:[],hsEvents:[...prior,{kind,actor:ownerId,revision:expectedRevision+1,card:"mystique",confirmation:"observed-at-table"}]};
  if(!validHsObservation(next)||!await validEditorial(a,snapshot.pack,snapshot.guide))return false;
  return updateSignedState(ownerId,session,expectedRevision,snapshot,next);
 }catch{return false;}
}
// Trusted server action must explicitly confirm an observation at the table.
// No HTTP mutation or client call in R49L.
export async function transitionSafeCampaign(ownerId:string,session:string,expectedRevision:number,command:unknown):Promise<boolean>{
 // Component observations use a separate exact-label entry point.
 if(command&&typeof command==="object"&&"kind" in command&&(command.kind==="confirm-component"||command.kind==="revoke-component"))return false;
 return applySafeCampaignCommand(ownerId,session,expectedRevision,()=>command);
}
export async function changeSafeCampaignComponent(ownerId:string,session:string,expectedRevision:number,kind:"confirm-component"|"revoke-component",label:unknown):Promise<boolean>{
 if(kind!=="confirm-component"&&kind!=="revoke-component")return false;
 return applySafeCampaignCommand(ownerId,session,expectedRevision,pack=>{
  const component=observedComponentByLabel(pack,label);
  return component?{kind,component}:null;
 });
}
async function applySafeCampaignCommand(ownerId:string,session:string,expectedRevision:number,resolveCommand:(pack:NonNullable<ReturnType<typeof approveCampaignPack>>)=>unknown):Promise<boolean>{
 if(!modeEnabled("campagne"))return false;
 try{
  const snapshot=await safeStore.load(ownerId,session);if(!snapshot)return false;
  const authority=parseSafeAuthority(snapshot.authority);
  if(!authority||authority.edition!=="arcs-vf-campaign-2024"||!authority.campaignRegistrationSha||authority.owner!==ownerId)return false;
  const pack=approveCampaignPack(snapshot.pack,authority);
  if(!pack||canonicalGuideSha(snapshot.guide)!==authority.guideSha)return false;
  const state=validateCampaignProgress(pack,snapshot.state,authority.campaignRegistrationSha);
  if(!state||state.id!==session||state.owner!==ownerId||state.gameId!==authority.gameId||state.authoritySha!==canonicalGuideSha(authority)||state.guideRevision!==snapshot.guideRevision)return false;
  const next=prepareCampaignTransition(pack,state,ownerId,expectedRevision,resolveCommand(pack),authority.campaignRegistrationSha);
  if(!next||!await verifyExactSafeSources(safeStore,authority,pack.sources))return false;
  return updateSignedState(ownerId,session,expectedRevision,snapshot,next);
 }catch{return false;}
}

// Minimal owner-facing metadata; no raw pack, source paths, hashes or events.
// Reads fail closed under the same signed authority and exact-source policy.
const summarySchema=z.strictObject({
 session:id,gameId:id,mode:z.enum(["standard","heros-savoirs","campagne"]),
 players:z.union([z.literal(2),z.literal(3),z.literal(4)]),
 act:z.union([z.literal(1),z.literal(2),z.literal(3)]),
 phase:z.enum(["setup","play","between"]),revision:z.number().int().min(1).max(2147483647),componentObservation:z.literal(true).optional(),cardObservation:z.literal(true).optional()
});
export type SafeSessionSummary=z.infer<typeof summarySchema>;
export async function getSafeSessionSummary(ownerId:string,session:string):Promise<SafeSessionSummary|null>{
 if(!id.safeParse(ownerId).success||!id.safeParse(session).success)return null;
 try{
  const snapshot=await safeStore.load(ownerId,session);if(!snapshot)return null;
  const state=snapshot.state as Record<string,unknown>,a=parseSafeAuthority(snapshot.authority);
  if(!a||a.owner!==ownerId||state.owner!==ownerId||state.active!==true)return null;
  const campaignPack=state.mode==="campagne"?approveCampaignPack(snapshot.pack,a):null;
  const summary=summarySchema.safeParse({session,gameId:state.gameId,mode:state.mode,players:state.players,act:state.act,phase:state.phase,revision:state.revision,...(campaignPack?.format==="campaign-qualification-v2"?{componentObservation:true}:{}),...(state.mode==="heros-savoirs"?{cardObservation:true}:{})});
  if(!summary.success||!await validEditorial(a,snapshot.pack,snapshot.guide))return null;
  if(summary.data.mode==="campagne"){
   const pack=campaignPack;
   if(!pack||!a.campaignRegistrationSha||!validateCampaignProgress(pack,state,a.campaignRegistrationSha))return null;
  }
  const current=await safeStore.load(ownerId,session);
  if(!current||canonicalGuideSha(current)!==canonicalGuideSha(snapshot))return null;
  return summary.data;
 }catch{return null;}
}
type SafeSessionListEntry=SafeSessionSummary & {createdAt:string};
export type SafeSessionPage={sessions:SafeSessionListEntry[];nextCursor?:string};
export async function listSafeSessions(ownerId:string,gameId:string,cursor?:string):Promise<SafeSessionPage|null>{
 if(!safeSessionsEnabled()||!id.safeParse(ownerId).success||!id.safeParse(gameId).success)return null;
 try{
  if(!await eligibleGame(db,gameId)||!await db.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
  const marker=cursor===undefined?undefined:decodeSafeCursor(ownerId,gameId,cursor);
  if(cursor!==undefined&&!marker)return null;
  // Stable keyset: normal transitions change updatedAt, not createdAt.
  // Read only 21 metadata rows and validate at most 20 projections. Advance
  // past invalid candidates, including when the page contains no visible row.
  const rows=await db.griotteSafeSession.findMany({where:{ownerId,gameId,active:true,...(marker?{OR:[{createdAt:{lt:marker.createdAt}},{createdAt:marker.createdAt,id:{lt:marker.id}}]}:{})},select:{id:true,createdAt:true},orderBy:[{createdAt:"desc"},{id:"desc"}],take:21});
  const candidates=rows.slice(0,20),sessions:SafeSessionListEntry[]=[];
  for(const row of candidates){
   const summary=await getSafeSessionSummary(ownerId,row.id);
   if(summary?.gameId===gameId)sessions.push({...summary,createdAt:row.createdAt.toISOString()});
  }
  const nextCursor=rows.length>20?encodeSafeCursor(ownerId,gameId,candidates[19]):undefined;
  if(rows.length>20&&!nextCursor)return null;
  return {sessions,...(nextCursor?{nextCursor}:{})};
 }catch{return null;}
}
