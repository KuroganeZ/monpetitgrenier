import "server-only";
import {createHash} from "node:crypto";
import {z} from "zod";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {qualifiedFragments,arcsCardVisibleInMode} from "@/lib/griotte/qualification-pack";
import {rulesGuideImportSchema,type GuideBlock} from "@/lib/validation/rules-guide";
import {blockTexts,INLINE_LINK_RE} from "@/lib/validation/rules-guide-values";
import {approveCampaignPack,campaignArticles,validateCampaignProgress} from "./griotte-campaign-policy";
import type {Declared} from "@/lib/griotte/consultation-policy";
import {authorizeArcsSafePack,hsCommonCandidates,hsScopeNote} from "./griotte-arcs-scope";
import {hsHistorySchema,validHsObservation} from "./griotte-hs-observation";
import {safeSearchMatches} from "@/lib/griotte/safe-search";

// Candidate private server boundary. Not yet connected to the existing raw guide routes.
// No caller-supplied mode/act/revealed facts or source path is accepted.
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/);
const slug=z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const mode=z.enum(["standard","heros-savoirs","campagne"]);
const phase=z.enum(["setup","play","between","closed"]);
const sourceSchema=z.strictObject({id:slug,rulebookId:id,sha256:hash,bytes:z.number().int().min(1).max(64*1024*1024),physicalPages:z.number().int().min(1).max(2000),printedPages:z.number().int().min(1).max(2000),offset:z.number().int().min(0).max(1999)});
const authoritySchema=z.strictObject({
 owner:id,gameId:id,edition:slug,guideId:slug,gameBggId:z.literal(359871),guideSha:hash,packSha:hash,
 sources:z.array(sourceSchema).min(1).max(8),campaignRegistrationSha:hash.optional()
}).refine(a=>new Set(a.sources.map(s=>s.id)).size===a.sources.length&&new Set(a.sources.map(s=>s.rulebookId)).size===a.sources.length&&a.sources.every(s=>s.offset+s.printedPages<=s.physicalPages));
const stateSchema=z.strictObject({
 id,gameId:id,edition:slug,mode,phase,act:z.number().int().min(1).max(3),
 revision:z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
 owner:id,audience:z.array(id).min(1).max(100),
 players:z.number().int().min(2).max(4),
 revealed:z.array(z.strictObject({card:slug,act:z.number().int().min(1).max(3)})).max(100),
 authoritySha:hash,guideRevision:hash,active:z.boolean(),hsEvents:hsHistorySchema.optional()
}).refine(s=>new Set(s.audience).size===s.audience.length&&s.audience.includes(s.owner)&&
 new Set(s.revealed.map(r=>r.card)).size===s.revealed.length&&s.revealed.every(r=>r.act===s.act)&&
 (s.mode==="campagne"||(s.act===1&&s.phase!=="between")));
const surface=z.enum(["guide","search","lexique","suggestion","article","source","visual","bot","mcp","prefetch","offline"]);
const requestSchema=z.strictObject({session:id,revision:z.number().int().min(1),surface,article:slug.optional(),query:z.string().trim().min(1).max(120).optional()});
export type SafeAuthority=z.infer<typeof authoritySchema>;
export type SafeState=z.infer<typeof stateSchema>;
export function parseSafeAuthority(raw:unknown){const result=authoritySchema.safeParse(raw);return result.success?result.data:null;}
type Request=z.infer<typeof requestSchema>;
export type SafeSnapshot={authority:unknown,state:unknown,guide:unknown,pack:unknown,guideRevision:string};
export type SafeStore={
 // Adapter must enforce session membership in the DB and supply a consistent
 // transactional read. A route may only give a server-authenticated principal.
 load(principal:string,session:string):Promise<SafeSnapshot|null>;
 verifySource(gameId:string,source:z.infer<typeof sourceSchema>):Promise<boolean>;
 // Re-read trusted state, authority and guide revision from DB, never the client.
};
type Proof={sourceId:"livret-base"|"livret-campagne";pages:number[];section:string};
type Article={id:string;title:string;paragraphs:string[];proof:Proof[];scopeNote?:string};
type Result={status:"ok";articles:Article[]}|{status:"blocked"};
const blocked=():Result=>({status:"blocked"});
export function exactSafeSourceBytes(bytes:Uint8Array|null,source:Pick<z.infer<typeof sourceSchema>,"bytes"|"sha256">){return !!bytes&&bytes.length===source.bytes&&createHash("sha256").update(bytes).digest("hex")===source.sha256;}
// A source tuple must enumerate precisely the same documents as the pack, with
// unique registered rulebook IDs and physical/printed page bounds. This is
// necessary, not sufficient, for accepting a campaign qualification.
export async function verifyExactSafeSources(store:Pick<SafeStore,"verifySource">,rawAuthority:unknown,packSources:readonly {id:string;sha256:string;physicalPages:number;printedPages:number;offset:number}[]){
 const a=authoritySchema.safeParse(rawAuthority);if(!a.success)return false;
 const authority=a.data;
 if(packSources.length!==authority.sources.length||new Set(packSources.map(s=>s.id)).size!==packSources.length||
   packSources.some(x=>!authority.sources.some(y=>y.id===x.id&&y.sha256===x.sha256&&y.physicalPages===x.physicalPages&&y.printedPages===x.printedPages&&y.offset===x.offset)))return false;
 try{for(const src of authority.sources)if(!await store.verifySource(authority.gameId,src))return false;}catch{return false;}
 return true;
}
function snapshotKey(s:SafeSnapshot){return canonicalGuideSha({authority:s.authority,state:s.state,guideRevision:s.guideRevision,guide:s.guide,pack:s.pack});}
function projectText(block:GuideBlock,allowed:Set<string>):string[]{
 const txt=block.t==="steps"?block.x.flatMap(s=>[s.k,s.x]):blockTexts(block);
 // Never transfer inline links to a hidden guide item (including its label).
 return txt.map(t=>t.replace(INLINE_LINK_RE,(_m,target:string,label?:string)=>allowed.has(target)?(label??"Voir la fiche associée"):""));
}
function supported(req:Request){
 // Explicit allowlist; no PDF bytes, visuals, raw lexique, bot, MCP or caching.
 return ["guide","search","suggestion","article"].includes(req.surface)&&
 (req.surface==="article"?!!req.article&&!req.query:!req.article)&&
 (req.surface==="search"?!!req.query:!req.query);
}
/** The only output is a minimal, source-bound DTO. The route is not yet enabled. */
export async function safeProjection(store:SafeStore,principal:unknown,input:unknown):Promise<Result>{
 const who=id.safeParse(principal),q=requestSchema.safeParse(input);
 if(!who.success||!q.success||!supported(q.data))return blocked();
 try{
  const req=q.data,snapshot=await store.load(who.data,req.session);if(!snapshot)return blocked();
  const fingerprint=snapshotKey(snapshot);
  const a=authoritySchema.safeParse(snapshot.authority);
  if(!a.success)return blocked();
  const authority=a.data;
  if(authority.edition==="arcs-vf-campaign-2024"){
   // Only the isolated private experimental route may be enabled. Existing
   // raw guide screens remain outside this gate and must be fixed separately.
   if(process.env.MPG_GRIOTTE_SAFE_CAMPAIGN!=="1"||!authority.campaignRegistrationSha)return blocked();
   const pack=approveCampaignPack(snapshot.pack,authority);
   if(!pack||canonicalGuideSha(snapshot.guide)!==authority.guideSha)return blocked();
   const state=validateCampaignProgress(pack,snapshot.state,authority.campaignRegistrationSha);
   if(!state||state.id!==req.session||state.owner!==authority.owner||state.gameId!==authority.gameId||state.edition!==authority.edition||
     state.authoritySha!==canonicalGuideSha(authority)||state.guideRevision!==snapshot.guideRevision)return blocked();
   const articles=campaignArticles(pack,state,who.data,req.revision,authority.campaignRegistrationSha);
   if(!articles||!await verifyExactSafeSources(store,authority,pack.sources))return blocked();
   const current=await store.load(who.data,req.session);
   if(!current||fingerprint!==snapshotKey(current))return blocked();
   return selectArticles(req,articles);
  }
  if(authority.campaignRegistrationSha)return blocked();
  const s=stateSchema.safeParse(snapshot.state);
  if(!s.success||!validHsObservation(s.data))return blocked();
  const state=s.data;
  if(!state.active||state.phase==="closed"||state.id!==req.session||state.revision!==req.revision||
    state.owner!==authority.owner||state.gameId!==authority.gameId||state.edition!==authority.edition||
    state.authoritySha!==canonicalGuideSha(authority)||state.guideRevision!==snapshot.guideRevision||
    !state.audience.includes(who.data))return blocked();
  // Campaign deliberately closed until its real reviewed pack AND persistent
  // reveal lifecycle are implemented and independently tested.
  if(state.mode==="campagne")return blocked();
  if(authority.edition!=="arcs-vf-2024-base")return blocked();
  const guide=rulesGuideImportSchema.safeParse(snapshot.guide);if(!guide.success)return blocked();
  const approved=authorizeArcsSafePack(snapshot.pack,authority,guide.data);
  if(!approved)return blocked();
  const p=approved.pack;
  // Verify ALL registered source bytes, exact page metadata and mapping. No
  // caller source URL or alleged SHA is used. A missing source blocks everything.
  if(!await verifyExactSafeSources(store,authority,p.sources))return blocked();
  const facts:Declared={joueurs:state.players,mode:state.mode,"module:options":state.mode==="heros-savoirs","module:campagne":false,"module:lars":false,profil:true};
  if(state.mode==="heros-savoirs"&&state.revealed.some(r=>r.card==="mystique"))facts["card:mystique"]=true;
  const candidates=p.cards.filter(c=>arcsCardVisibleInMode(p,c.id,facts)).flatMap(c=>{
   const f=qualifiedFragments(p,c.id,facts,guide.data);
   return f?[{card:c,fragments:f,scopeNote:undefined as string|undefined}]:[];
  });
  if(state.mode==="heros-savoirs")candidates.push(...hsCommonCandidates(approved,facts,guide.data));
  const allowed=new Set(candidates.map(x=>x.card.id));
  const articles:Article[]=candidates.map(({card,fragments,scopeNote})=>({
   id:card.id,title:card.pvIsolation?.projectionTitle??guide.data.fiches.find(f=>f.id===card.id)!.titre,
   paragraphs:fragments.flatMap(x=>projectText(x.block,allowed)),
   ...(scopeNote?{scopeNote}:{}),
   proof:fragments.flatMap(x=>x.fragment.anchors.map(id=>p.anchors.find(a=>a.id===id)!)).map(a=>{if(a.sourceId!=="livret-base")throw Error("Unexpected proof source");return {sourceId:"livret-base" as const,pages:[...a.pages],section:a.section};})
  }));
  if(state.mode==="heros-savoirs"&&approved.scope){
   for(const a of articles)if(a.scopeNote)a.proof.push({sourceId:"livret-base",pages:[20,21,22],section:"Portée des règles générales et capacités des cartes"});
   articles.unshift({id:"installation-hs",title:"Mise en place avec Héros & Savoirs",scopeNote:hsScopeNote("general-default"),paragraphs:approved.scope.setup.map(s=>s.text),proof:[{sourceId:"livret-base",pages:[4,5,21],section:"Préparation A–M/P–Q et N–O du module"},{sourceId:"livret-base",pages:[20,21,22],section:"Portée des règles générales et capacités des cartes"}]});
  }
  // Re-read whole authority, state and exact guide and pack after async source
  // checks, before serialization. Any change yields the same opaque denial.
  const current=await store.load(who.data,req.session);
  if(!current||fingerprint!==snapshotKey(current))return blocked();
  return selectArticles(req,articles);
 }catch{return blocked();}
}

function selectArticles(req:Request,articles:Article[]):Result{
 const selected=req.surface==="article"?articles.filter(x=>x.id===req.article):req.surface==="search"?articles.filter(x=>[x.title,...x.paragraphs].some(t=>safeSearchMatches(t,req.query!))):articles;
 if(req.surface==="article"&&!selected.length)return blocked();
 return {status:"ok",articles:selected};
}
