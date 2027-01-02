import "server-only";
import {readFile} from "node:fs/promises";
import {z} from "zod";
import {db} from "@/lib/db";
import {canonicalGuideSha,CONSULTATION_REGISTRY} from "@/lib/griotte/consultation-pin";
import {getRulesGuideWithConsultationRevision} from "@/server/rules-guide";
import {verifyRulebookForConsultation} from "@/server/rulebooks";
import {referenceId,referenceSha,referenceRow,referenceRequest,type ReferenceContext,type ReferenceResult,type ReferenceRow} from "@/lib/griotte/eclipse-reference-contract";
const pin=CONSULTATION_REGISTRY.eclipse;
const hashes={
 guide:"6fd96fa5851353551e070e0f0eeee7cea9ac359d9409092e5f9dd69a49539f6b",
 pack:"b5c95f65134bceb8b05a835181b81954bd2cd8857ad63fb5bd9ccb00f8680942",
 j:"79d56e59e6416d3164e334f3fa8110246a675bacb5140a4babbd97c9c718580a",
 k:"4d9e47509b77b3516d208b13996885ac392ecbbccafb66b90c31f3e36ba78c70",
 l:"4784d9da9ec80e8776a34cabc3a63134f912e851a80a7d137f12645f1d621f3e",
 ledger:"a97c4988b7b707bd5db528e859e0f84e338e5e3c718cdcede641ae3da092a73d"
} as const;
export const ECLIPSE_REFERENCE_SHA="820f2b25826ffbe8b3b6b54312460552b6b20204f7a563221e0852cf55e9b480";
const EN={sha:"cdeb27ad10dcb5a3c95e580818399895a3b3755f1e157c7970bb8939d8f753ac",bytes:12035585} as const;
const manifestSchema=z.strictObject({ownerId:z.string().min(1).max(100),gameId:z.string().min(1).max(100),rulebookVF:z.string().min(1).max(100),rulebookEN:z.string().min(1).max(100),edition:z.literal(pin.edition),guideSha:z.literal(hashes.guide),packSha:z.literal(hashes.pack),referenceSha:z.literal(ECLIPSE_REFERENCE_SHA),vfSha:z.literal(pin.sourceSha),enSha:z.literal(EN.sha)});
const payloadSchema=z.strictObject({version:z.literal(2),hashes:z.strictObject({guide:z.literal(hashes.guide),pack:z.literal(hashes.pack),j:z.literal(hashes.j),k:z.literal(hashes.k),l:z.literal(hashes.l),ledger:z.literal(hashes.ledger)}),rows:z.array(referenceRow).length(345)});
export const eclipseReferenceEnabled=()=>process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE==="1";
const blocked=():ReferenceResult=>({status:"blocked"});
async function readJson(path:string|undefined,max:number){
 if(!path)throw Error("missing config");
 const bytes=await readFile(/* turbopackIgnore: true */path);
 if(bytes.length>max)throw Error("large config");
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
async function config(ownerId:string){
 if(!eclipseReferenceEnabled()||!ownerId)return null;
 const digest=process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE_AUTHORITY;
 if(!referenceSha.safeParse(digest).success)return null;
 const parsed=manifestSchema.safeParse(await readJson(process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE_MANIFEST,4096));
 if(!parsed.success)return null;
 const m=parsed.data;
 if(m.ownerId!==ownerId||m.rulebookVF===m.rulebookEN||canonicalGuideSha(m)!==digest)return null;
 const raw=await readJson(process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE_DATA,600_000);
 if(canonicalGuideSha(raw)!==ECLIPSE_REFERENCE_SHA)return null;
 const p=payloadSchema.safeParse(raw);
 if(!p.success||new Set(p.data.rows.map(x=>x.id)).size!==p.data.rows.length)return null;
 const pack=await readJson(process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE_PACK,600_000);
 if(canonicalGuideSha(pack)!==hashes.pack||!Array.isArray(pack.cards)||pack.cards.length!==22||!pack.cards.every((c:{review?:{status?:string}})=>c.review?.status==="pending"))return null;
 return {m,digest,rows:p.data.rows};
}
async function scope(ownerId:string){
 const a=await config(ownerId);if(!a)return null;
 const {m}=a;
 const row=await db.game.findFirst({where:{id:m.gameId,bggId:pin.bggId,partedAt:null,parentGameId:null},select:{id:true}});
 if(!row||!await db.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
 const stored=await getRulesGuideWithConsultationRevision(m.gameId);
 if(!stored||stored.guide.formatVersion!=="3"||stored.guide.jeu.id!==pin.guideId||stored.guide.jeu.editionConnue!==pin.editionText||canonicalGuideSha(stored.guide)!==m.guideSha)return null;
 const [vf,en]=await Promise.all([verifyRulebookForConsultation(m.gameId,m.rulebookVF,pin.sourceSha,pin.sourceBytes),verifyRulebookForConsultation(m.gameId,m.rulebookEN,EN.sha,EN.bytes)]);
 if(!vf||!en)return null;
 const current=await getRulesGuideWithConsultationRevision(m.gameId),again=await config(ownerId);
 if(!current||current.revision!==stored.revision||!again||again.digest!==a.digest)return null;
 return {gameId:m.gameId,revision:canonicalGuideSha({authority:a.digest,guideRevision:current.revision,reference:ECLIPSE_REFERENCE_SHA}),guide:current.guide,rows:again.rows};
}
export async function eclipseReferenceOwnerGameId(ownerId:string):Promise<string|null>{
 try{return (await scope(ownerId))?.gameId??null;}catch{return null;}
}
export async function eclipseReferenceOwnerAllowed(ownerId:string){
 try{return !!await scope(ownerId)}catch{return false;}
}
// A distinct explicit opt-in is required for the existing deterministic
// versions. The activation binds both verified sources and the new guide
// revision. Old case receipts cannot migrate across the authority change.
export async function eclipseReferenceAtomicAuthority(ownerId:string,gameId:string){
 if(process.env.MPG_GRIOTTE_ECLIPSE_REFERENCE_ATOMIC!=="1")return null;
 try{const s=await scope(ownerId);return s&&s.gameId===gameId?canonicalGuideSha({kind:"eclipse-reference-atomic-v2",revision:s.revision}):null;}catch{return null;}
}
function inContext(r:ReferenceRow,c:ReferenceContext){
 return (!r.players||r.players.includes(c.players))&&(r.module==="all"||r.module===c.module||r.module==="terriens"&&c.profile==="terriens"||r.module==="terriens-base"&&c.module==="base"&&c.profile==="terriens");
}
export async function eclipseReference(ownerId:string,input:unknown):Promise<ReferenceResult>{
 try{
  const req=referenceRequest.safeParse(input);if(!req.success)return blocked();
  const s=await scope(ownerId);if(!s)return blocked();
  const groups=new Map<string,{title:string;rows:ReferenceRow[]}>();
  for(const r of s.rows.filter(r=>inContext(r,req.data.context))){
   const parents=r.id.startsWith("rule-")&&r.parent?[r.parent]:r.parents??[];
   // Notes keep an individual searchable entry AND appear in every appropriate fiche.
   const ids=[...(r.id.startsWith("rule-")?[]:[r.id]),...parents.map(p=>"fiche-"+p)];
   for(const id of ids){
    if(!referenceId.safeParse(id).success)return blocked();
    const group=groups.get(id);
    if(group)group.rows.push(r);
    else {
     const f=id.startsWith("fiche-")?s.guide.fiches.find(f=>"fiche-"+f.id===id):null;
     if(id.startsWith("fiche-")&&!f)return blocked();
     groups.set(id,{title:id==="fiche-plateaux-terriens"&&req.data.context.profile==="other"?"Préparer son plateau Peuple":f?.titre??r.title,rows:[r]});
    }
   }
  }
  const revision=canonicalGuideSha({scope:s.revision,context:req.data.context});
  if(req.data.op==="catalogue"){
   const normalize=(v:string)=>v.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
   const tokens=normalize(req.data.query??"").trim().split(/\s+/).filter(Boolean);
   return {status:"catalogue",revision,items:[...groups].filter(([,g])=>{
    const hay=normalize([g.title,...g.rows.flatMap(x=>[x.title,...x.body])].join(" "));
    return tokens.every(token=>hay.includes(token));
   }).map(([id,g])=>({id,title:g.title,category:id.startsWith("fiche-")?"Règles":g.rows[0].category,reserved:g.rows.every(x=>x.status==="reserved"),count:g.rows.length,searchText:g.rows.map(x=>x.title).join(" ")}))};
  }
  if(req.data.revision!==revision)return {status:"changed"};
  const g=groups.get(req.data.id);if(!g)return {status:"out-of-scope"};
  return {status:"article",revision,title:g.title,rows:g.rows};
 }catch{return blocked();}
}
