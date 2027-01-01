import "server-only";
import { z } from "zod";
import { canonicalGuideSha } from "@/lib/griotte/consultation-pin";

// A separate campaign authority. No text from an arbitrary stored RulesGuide
// or client query can enter its narrow DTO. The operator pins the exact pack,
// and the state is reconstructed from owner confirmations.
const id=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/);
const slug=z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const act=z.union([z.literal(1),z.literal(2),z.literal(3)]);
const phase=z.enum(["setup","play","between","closed"]);
const players=z.union([z.literal(2),z.literal(3),z.literal(4)]);
const source=z.strictObject({id:slug,sha256:hash,physicalPages:z.number().int().min(1).max(2000),printedPages:z.number().int().min(1).max(2000),offset:z.number().int().min(0).max(1999)});
const review=z.strictObject({sourceReviewSha:hash,editorialSha:hash,oracleSha:hash,scopeSha:hash});
const componentId=z.literal("flagship");
const observation=z.strictObject({component:componentId,act});
const component=z.strictObject({id:componentId,sourceId:z.literal("livret-campagne"),sourceSha:hash,pages:z.array(z.number().int().min(22).max(30)).min(1).max(7),acts:z.array(act).min(1).max(3),phases:z.array(z.enum(["setup","play","between"])).min(1).max(3)});
const clause=z.strictObject({
 id:slug,article:slug,title:z.string().min(1).max(90),sourceId:z.enum(["livret-base","livret-campagne"]),pages:z.array(z.number().int().min(1)).min(1).max(5),section:z.string().min(1).max(160),
 acts:z.array(act).min(1).max(3),phases:z.array(z.enum(["setup","play","between"])).min(1).max(3),players:z.array(players).min(1).max(3),
 // Card-specific text can only be opened by a whitelisted ID tied to the
 // exact edition and current act, explicitly confirmed by the session owner.
 card:slug.optional(),component:componentId.optional(),text:z.string().min(1).max(1200)
});
const card=z.strictObject({id:slug,act,phases:z.array(z.enum(["setup","play","between"])).min(1).max(3),sourceSha:hash});
const distinct=(x:readonly unknown[])=>new Set(x).size===x.length;
const packSchema=z.strictObject({
 format:z.enum(["campaign-qualification-v1","campaign-qualification-v2"]),edition:z.literal("arcs-vf-campaign-2024"),gameBggId:z.literal(359871),guideId:z.literal("arcs"),guideSha:hash,
 status:z.enum(["pending","reviewed"]),review:review.optional(),sources:z.array(source).length(2),cards:z.array(card).max(512),components:z.array(component).length(1).optional(),clauses:z.array(clause).min(1).max(512)
}).superRefine((p,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:"custom",message});
 if((p.status==="reviewed")!==!!p.review)fail("review binding");
 const v2=p.format==="campaign-qualification-v2";
 if(v2!==!!p.components||!v2&&Object.hasOwn(p,"components")||!v2&&p.clauses.some(c=>Object.hasOwn(c,"component")))fail("pack version fields");
 if(!distinct(p.sources.map(s=>s.id))||!distinct(p.cards.map(c=>c.id))||!distinct(p.clauses.map(c=>c.id)))fail("duplicate");
 if(!p.sources.every(s=>s.offset+s.printedPages<=s.physicalPages))fail("page bounds");
 // Exact VF source identities: no cross-edition substitution, no EN fallback.
 const b=p.sources.find(s=>s.id==="livret-base"),c=p.sources.find(s=>s.id==="livret-campagne");
 if(!b||b.sha256!=="8f6cac68f79bc1c0238e22d67f2d5f98237d1d8f066a4da970d8e5d88897f2c2"||b.physicalPages!==24||b.printedPages!==24||b.offset!==0||
   !c||c.sha256!=="74c147882dbc1d5c06ecffcc6950afc58b7de610058cb1ee02dac0ba2d328a12"||c.physicalPages!==32||c.printedPages!==32||c.offset!==0)fail("edition sources");
 for(const r of p.components??[]){
  if(r.sourceSha!==c?.sha256||!distinct(r.pages)||!distinct(r.acts)||!distinct(r.phases)||r.pages.some(page=>![22,23,24,25,28,29,30].includes(page))||!p.clauses.some(a=>a.component===r.id))fail("component registry");
 }
 for(const a of p.clauses){
  const s=p.sources.find(s=>s.id===a.sourceId);
  if(!s||a.pages.some(p=>p>s.printedPages)||!distinct(a.pages)||!distinct(a.acts)||!distinct(a.phases)||!distinct(a.players))fail("clause gate");
  // No raw links, markup or arbitrary URL can carry hidden labels/identities.
  if(/[[\]<>]|https?:\/\//i.test(a.text+" "+a.title+" "+a.section))fail("unsafe rich content");
  if(a.component){const r=p.components?.find(r=>r.id===a.component);if(a.card||!v2||!r||r.sourceId!==a.sourceId||r.sourceSha!==s?.sha256||!a.pages.every(pg=>r.pages.includes(pg))||!a.acts.every(x=>r.acts.includes(x))||!a.phases.every(x=>r.phases.includes(x)))fail("component gate");}
  if(a.card){const r=p.cards.find(c=>c.id===a.card);if(!r||r.sourceSha!==s?.sha256||a.acts.length!==1||a.acts[0]!==r.act||a.phases.some(ph=>!r.phases.includes(ph)))fail("card gate");}
 }
 // Reviewed generic campaign references must carry both the campaign caveat and
 // the base procedure through the same gate. Search returns an entire article.
 // Prefix is reserved to distinguish these from the numbered campaign atoms.
 for(const a of p.clauses.filter(c=>c.article.startsWith("reference-")||c.id.startsWith("reference-"))){
  const pair=p.clauses.filter(c=>c.article===a.article);
  if(!v2||!a.article.startsWith("reference-")||!a.id.startsWith("reference-")||pair.length!==2||
   pair[0].sourceId!=="livret-campagne"||pair[1].sourceId!=="livret-base"||
   pair.some(c=>!c.id.startsWith("reference-")||c.title!==a.title||c.card||c.component||
    c.acts.join(",")!=="1,2,3"||c.phases.join(",")!=="play"||
    c.players.join(",")!==a.players.join(",")||!["2","2,3,4"].includes(c.players.join(","))))fail("reference pair gate");
 }
 for(const r of p.cards){if(!distinct(r.phases)||!p.clauses.some(c=>c.card===r.id))fail("unused reveal identity");}
});
export type CampaignPack=z.infer<typeof packSchema>;
type CampaignProof={sourceId:"livret-base"|"livret-campagne";pages:number[];section:string};
export type CampaignArticle={id:string;title:string;paragraphs:string[];proof:CampaignProof[]};
type CampaignBinding={edition:string;gameBggId:number;guideId:string;guideSha:string;packSha:string};
const verified=new WeakSet<object>();
export type ApprovedCampaign=CampaignPack&{readonly __approvedCampaign:unique symbol};
const freeze=<T>(v:T):T=>{if(v&&typeof v==="object"){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
export function approveCampaignPack(raw:unknown,binding:CampaignBinding):ApprovedCampaign|null{
 const parsed=packSchema.safeParse(raw);if(!parsed.success)return null;
 const p=parsed.data;
 if(p.status!=="reviewed"||p.edition!==binding.edition||p.gameBggId!==binding.gameBggId||p.guideId!==binding.guideId||p.guideSha!==binding.guideSha||canonicalGuideSha(p)!==binding.packSha)return null;
 const v=freeze(p);verified.add(v);return v as ApprovedCampaign;
}
const command=z.discriminatedUnion("kind",[
 z.strictObject({kind:z.literal("begin-play")}),
 z.strictObject({kind:z.literal("finish-act")}),
 z.strictObject({kind:z.literal("start-next-act")}),
 z.strictObject({kind:z.literal("close")}),
 z.strictObject({kind:z.literal("revoke-member"),member:id}),
 z.strictObject({kind:z.literal("confirm-reveal"),card:slug}),
 z.strictObject({kind:z.literal("confirm-component"),component:componentId}),
 z.strictObject({kind:z.literal("revoke-component"),component:componentId})
]);
const event=z.strictObject({actor:id,revision:z.number().int().min(2).max(2147483647),confirmation:z.literal("observed-at-table"),command});
const progressSchema=z.strictObject({
 id,gameId:id,owner:id,edition:z.literal("arcs-vf-campaign-2024"),mode:z.literal("campagne"),
 authoritySha:hash,guideRevision:hash,players,initialAudience:z.array(id).min(1).max(100),
 revision:z.number().int().min(1).max(2147483647),active:z.boolean(),act,phase,audience:z.array(id).min(1).max(100),
 revealed:z.array(z.strictObject({card:slug,act})).max(512),observedComponents:z.array(observation).max(1).optional(),events:z.array(event).max(1024)
});
export type CampaignProgress=z.infer<typeof progressSchema>;
type Command=z.infer<typeof command>;
type Derived={act:1|2|3;phase:"setup"|"play"|"between"|"closed";active:boolean;audience:string[];revealed:{card:string;act:1|2|3}[];observedComponents?:z.infer<typeof observation>[];revision:number};
function applyDerived(p:ApprovedCampaign,d:Derived,owner:string,cmd:Command):Derived|null{
 if(!d.active||d.phase==="closed"||d.revision>=2147483647)return null;
 const next:Derived={...d,audience:[...d.audience],revealed:d.revealed.map(r=>({...r})),...(d.observedComponents?{observedComponents:d.observedComponents.map(r=>({...r}))}:{}),revision:d.revision+1};
 switch(cmd.kind){
  case "begin-play":if(d.phase!=="setup")return null;next.phase="play";break;
  case "finish-act":if(d.phase!=="play")return null;next.phase="between";break;
  case "start-next-act":if(d.phase!=="between"||d.act===3)return null;next.act=(d.act+1) as 2|3;next.phase="setup";next.revealed=[];if(next.observedComponents)next.observedComponents=[];break;
  case "close":next.active=false;next.phase="closed";next.revealed=[];if(next.observedComponents)next.observedComponents=[];break;
  case "revoke-member":if(cmd.member===owner||!d.audience.includes(cmd.member))return null;next.audience=d.audience.filter(x=>x!==cmd.member);break;
  case "confirm-component":{
   const r=p.components?.find(c=>c.id===cmd.component);
   if(p.format!=="campaign-qualification-v2"||!next.observedComponents||!r||!r.acts.includes(d.act)||!r.phases.includes(d.phase)||next.observedComponents.some(x=>x.component===cmd.component))return null;
   next.observedComponents.push({component:r.id,act:d.act});break;
  }
  case "revoke-component":{
   if(p.format!=="campaign-qualification-v2"||!next.observedComponents||!next.observedComponents.some(x=>x.component===cmd.component&&x.act===d.act))return null;
   next.observedComponents=next.observedComponents.filter(x=>x.component!==cmd.component);break;
  }
  case "confirm-reveal":{
   const r=p.cards.find(c=>c.id===cmd.card);
   if(!r||r.act!==d.act||!r.phases.includes(d.phase)||d.revealed.some(x=>x.card===cmd.card))return null;
   next.revealed.push({card:r.id,act:d.act});break;
  }
 }
 return next;
}
// The stored current fields are redundant, checked against an append-only
// history. A forged future act, player, reveal revision, or replay is denied.
// Initial audience/players/authority must be operator-bound; no registration
// route is available in this candidate.
export function campaignRegistrationSha(s:Pick<CampaignProgress,"id"|"gameId"|"owner"|"edition"|"players"|"initialAudience"|"guideRevision">){
 return canonicalGuideSha({id:s.id,gameId:s.gameId,owner:s.owner,edition:s.edition,players:s.players,initialAudience:s.initialAudience,guideRevision:s.guideRevision});
}
export function validateCampaignProgress(pack:ApprovedCampaign,input:unknown,registrationSha:string):CampaignProgress|null{
 if(!verified.has(pack))return null;
 const parsed=progressSchema.safeParse(input);if(!parsed.success)return null;
 const s=parsed.data;
 const v2=pack.format==="campaign-qualification-v2";
 if(v2!==Array.isArray(s.observedComponents)||!v2&&Object.hasOwn(s,"observedComponents"))return null;
 if(campaignRegistrationSha(s)!==registrationSha||!distinct(s.initialAudience)||!s.initialAudience.includes(s.owner)||s.revision!==s.events.length+1)return null;
 let d:Derived={act:1,phase:"setup",active:true,audience:[...s.initialAudience],revealed:[],...(v2?{observedComponents:[]}:{}),revision:1};
 for(const ev of s.events){
  if(ev.actor!==s.owner||ev.revision!==d.revision+1)return null;
  const n=applyDerived(pack,d,s.owner,ev.command);if(!n)return null;d=n;
 }
 const current={act:s.act,phase:s.phase,active:s.active,audience:s.audience,revealed:s.revealed,...(v2?{observedComponents:s.observedComponents}:{}),revision:s.revision};
 return canonicalGuideSha(d)===canonicalGuideSha(current)?s:null;
}
export function prepareCampaignTransition(pack:ApprovedCampaign,input:unknown,actor:string,expectedRevision:number,raw:unknown,registrationSha:string):CampaignProgress|null{
 const s=validateCampaignProgress(pack,input,registrationSha),cmd=command.safeParse(raw);
 if(!s||!cmd.success||actor!==s.owner||s.revision!==expectedRevision||s.events.length>=1024)return null;
 const d=applyDerived(pack,s,s.owner,cmd.data);if(!d)return null;
 // Only a trusted owner-confirmation action may call this function. It is
 // not a read route and does not establish that the physical event happened.
 return validateCampaignProgress(pack,{...s,...d,events:[...s.events,{actor,revision:d.revision,confirmation:"observed-at-table",command:cmd.data}]},registrationSha);
}
export function campaignArticles(pack:ApprovedCampaign,input:unknown,principal:string,expectedRevision:number,registrationSha:string):CampaignArticle[]|null{
 const s=validateCampaignProgress(pack,input,registrationSha);
 if(!s||!s.active||!s.audience.includes(principal)||s.revision!==expectedRevision||s.phase==="closed")return null;
 const currentPhase=s.phase;
 const visible=pack.clauses.filter(c=>c.acts.includes(s.act)&&c.phases.includes(currentPhase)&&c.players.includes(s.players)&&(!c.card||s.revealed.some(r=>r.card===c.card&&r.act===s.act))&&(!c.component||s.observedComponents?.some(r=>r.component===c.component&&r.act===s.act)));
 const output=new Map<string,CampaignArticle>();
 for(const c of visible){
  const current=output.get(c.article);
  if(current&&current.title!==c.title)return null;
  const proof={sourceId:c.sourceId,pages:[...c.pages],section:c.section};
  if(current){current.paragraphs.push(c.text);current.proof.push(proof);}
  else output.set(c.article,{id:c.article,title:c.title,paragraphs:[c.text],proof:[proof]});
 }
 return [...output.values()];
}

/** Closed vocabulary: never expose it in the DTO or suggest completions.
 * The label is an owner's explicit attestation, not automatic detection. */
export function observedComponentByLabel(p:ApprovedCampaign,label:unknown):z.infer<typeof componentId>|null{
 if(!verified.has(p)||p.format!=="campaign-qualification-v2"||typeof label!=="string"||label.length>100)return null;
 const normalized=label.normalize("NFKD").replace(/\p{M}/gu,"").trim().replace(/\s+/gu," ").toLowerCase();
 return normalized==="vaisseau amiral"&&p.components?.some(c=>c.id==="flagship")?"flagship":null;
}
