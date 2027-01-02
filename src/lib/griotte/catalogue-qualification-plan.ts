// R54 private qualification operator. Only exact reviewed rule deltas may replace
// an already installed R53 guide. No public route imports this module.
import {z} from "zod";
import {canonicalGuideSha} from "./consultation-pin";
import {R53_BGG_IDS,r53Sha,r53Id,r53Folder,r53Target,r53BackupEvidence,r53ReferenceIdentity,type R53Sources} from "./catalogue-production-plan";
import {catalogueManifestSchema,type CatalogueManifest} from "./catalogue-authority";
import type {AuthorizedPack} from "./qualification-pack";
import {type RulesGuide,type GuideFiche} from "@/lib/validation/rules-guide";
import {blockTexts,INLINE_LINK_RE} from "@/lib/validation/rules-guide-values";

const cardFields=["essentiel","detail","refs","pv","spoiler","titre","accroche","liens","cat"] as const;
const topFields=["pointsAVerifier","couverture","choixPerimetre","categories"] as const;
const unique=(xs:readonly unknown[])=>new Set(xs).size===xs.length;
const cardDelta=z.strictObject({id:r53Id,beforeSha:z.union([r53Sha,z.literal("absent")]),afterSha:r53Sha,fields:z.array(z.enum([...cardFields,"added"])).min(1).max(cardFields.length),review:z.string().trim().min(1).max(1000)});
const topDelta=z.strictObject({field:z.enum(topFields),beforeSha:r53Sha,afterSha:r53Sha,review:z.string().trim().min(1).max(1000)});
export const r54Delta=z.strictObject({cards:z.array(cardDelta).max(1000),top:z.array(topDelta).max(topFields.length)}).superRefine((d,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:"custom",message});
 if(!unique(d.cards.map(x=>x.id))||!unique(d.top.map(x=>x.field)))fail("Duplicate reviewed delta.");
 for(const c of d.cards)if(!unique(c.fields)||(c.beforeSha==="absent"?c.fields.length!==1||c.fields[0]!=="added":c.fields.includes("added")||c.beforeSha===c.afterSha))fail("Invalid card delta.");
 if(d.top.some(t=>t.beforeSha===t.afterSha))fail("Unchanged top-level delta.");
});
export type R54Delta=z.infer<typeof r54Delta>;
// Missing optional properties have a distinct canonical digest from explicit null.
export const r54ValueSha=(v:unknown)=>canonicalGuideSha(v===undefined?{present:false}:{present:true,value:v});
const same=(a:unknown,b:unknown)=>r54ValueSha(a)===r54ValueSha(b);
function fields(a:object,b:object){
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>;
 return [...new Set([...Object.keys(x),...Object.keys(y)])].filter(k=>!same(x[k],y[k])).sort();
}
function inlineTargets(card:GuideFiche){
 const refs=new Set<string>();
 for(const t of [...card.essentiel,...card.detail].flatMap(b=>blockTexts(b)))
  for(const m of t.matchAll(new RegExp(INLINE_LINK_RE.source,INLINE_LINK_RE.flags)))refs.add(m[1]);
 return refs;
}
export function assertR54Delta(before:RulesGuide,after:RulesGuide,reviewed:R54Delta){
 const d=r54Delta.parse(reviewed);
 if(before.formatVersion!=="3"||after.formatVersion!=="3"||!before.apprentissageV1||!after.apprentissageV1||!same(before.apprentissageV1,after.apprentissageV1))throw Error("Learning pack must remain exact after schema normalization.");
 const old={...before,jeu:{...before.jeu}},now={...after,jeu:{...after.jeu}};
 // Everything except explicit rule/card and documentary coverage/PV changes is immutable.
 const a={...old,ficheDelta:undefined,fiches:undefined,pointsAVerifier:undefined,couverture:undefined,categories:undefined,jeu:{...old.jeu,choixPerimetre:undefined}};
 const b={...now,ficheDelta:undefined,fiches:undefined,pointsAVerifier:undefined,couverture:undefined,categories:undefined,jeu:{...now.jeu,choixPerimetre:undefined}};
 if(!same(a,b))throw Error("Unapproved guide metadata, source, structure or pedagogy change.");
 // One independently reviewed structural correction: three extension profiles
 // must not stay classified as base factions. Nothing else may move or change.
 const factionMoves=new Set(["nebulons-des-nuages","acolytes-de-lastre-noir","krawln"]);
 const moved=before.fiches.filter(o=>after.fiches.some(n=>n.id===o.id&&n.cat!==o.cat));
 const categoryChanged=!same(before.categories,after.categories);
 if(categoryChanged||moved.length){
  const added=after.categories.filter(n=>!before.categories.some(o=>o.id===n.id));
  const old=after.categories.filter(n=>before.categories.some(o=>o.id===n.id));
  if(before.jeu.id!=="andromedas-edge"||!categoryChanged||!same(old,before.categories)||added.length!==1||added[0].id!=="factions-embrasement"||added[0].module!=="embrasement"||added[0].profils!==true||!before.modules.some(m=>m.id==="embrasement")||moved.length!==3||moved.some(o=>!factionMoves.has(o.id)||o.cat!=="factions"||after.fiches.find(n=>n.id===o.id)?.cat!=="factions-embrasement"))throw Error("Unapproved category structure or faction reclassification.");
 }
 if(!before.pointsAVerifier.every(p=>after.pointsAVerifier.some(n=>n.id===p.id)))throw Error("Existing vigilance records cannot disappear.");
 const oldIds=before.fiches.map(c=>c.id),newIds=after.fiches.map(c=>c.id);
 if(!unique(oldIds)||!unique(newIds)||!same(oldIds,newIds.filter(id=>oldIds.includes(id))))throw Error("Existing card identities/order must remain exact.");
 const changed=new Set<string>();
 for(const n of after.fiches){
  const o=before.fiches.find(c=>c.id===n.id);
  if(o&&same(o,n))continue;
  const r=d.cards.find(c=>c.id===n.id);if(!r||r.afterSha!==canonicalGuideSha(n)||r.beforeSha!==(o?canonicalGuideSha(o):"absent"))throw Error("Card delta hash not approved.");
  if(!o){if(r.fields.length!==1||r.fields[0]!=="added")throw Error("Card addition not approved.");}
  else{
   const f=fields(o,n);
   if(!same(f,[...r.fields].sort())||f.some(k=>!cardFields.includes(k as typeof cardFields[number])))throw Error("Changed card fields not approved.");
   if(o.spoiler&&!n.spoiler)throw Error("Spoiler protection cannot be reduced.");
   const reachable=new Set([...n.liens,...inlineTargets(n)]);
   if(o.liens.some(id=>!n.liens.includes(id))||[...inlineTargets(o)].some(id=>!reachable.has(id)))throw Error("Existing links cannot disappear.");
  }
  changed.add(n.id);
 }
 if(changed.size!==d.cards.length)throw Error("Unused card delta approval.");
 const top=(g:RulesGuide,key:typeof topFields[number])=>key==="choixPerimetre"?g.jeu.choixPerimetre:g[key];
 const changedTop=topFields.filter(k=>!same(top(before,k),top(after,k)));
 if(changedTop.length!==d.top.length||changedTop.some(key=>{
  const r=d.top.find(t=>t.field===key);return !r||r.beforeSha!==r54ValueSha(top(before,key))||r.afterSha!==r54ValueSha(top(after,key));
 }))throw Error("Top-level delta not approved.");
}
const entry=z.strictObject({
 folder:r53Folder,gameId:r53Id,bggId:z.number().int().positive(),
 beforeGuideSha:r53Sha,afterGuideSha:r53Sha,beforeRevision:r53Sha,
 guideFileSha:r53Sha,sourceConfigSha:r53Sha,learningFileSha:r53Sha,learningManifestFileSha:r53Sha,archiveConfigSha:r53Sha.optional(),
 packFileSha:r53Sha,delta:r54Delta,originalSourceConfigSha:r53Sha.optional(),sourceBindingReviewSha:r53Sha.optional(),
});
export const r54Batch=z.strictObject({
 format:z.literal("r54-private-qualification-v1"),target:r53Target,expectedSnapshotSha:r53Sha,backup:r53BackupEvidence,
 ownerId:r53Id,catalogueFileSha:r53Sha,catalogueSha:r53Sha,
 entries:z.array(entry).length(5),
}).superRefine((m,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:"custom",message});
 if(!unique(m.entries.map(e=>e.folder))||!unique(m.entries.map(e=>e.gameId))||!same([...m.entries.map(e=>e.bggId)].sort((a,b)=>a-b),R53_BGG_IDS))fail("Exact five-game scope required.");
 if(m.backup.restoredSnapshotSha!==m.expectedSnapshotSha||m.backup.dump.file===m.backup.rulebooks.file)fail("Fresh restored backup required.");
 if(m.entries.some(e=>e.bggId===248562?(!e.originalSourceConfigSha||!e.sourceBindingReviewSha):(!!e.originalSourceConfigSha||!!e.sourceBindingReviewSha)))fail("Only exact MK shared-source correction receipt may accompany batch.");
 if(m.entries.some(e=>e.bggId!==358661&&(e.delta.cards.some(c=>c.fields.includes("cat"))||e.delta.top.some(t=>t.field==="categories"))))fail("Category reclassification is restricted to the reviewed extension family.");
 if(m.entries.filter(e=>!!e.archiveConfigSha).length!==1)fail("Exact private archive required.");
});
export type R54Batch=z.infer<typeof r54Batch>;
export type R54Entry=R54Batch["entries"][number];
export function assertR54Catalogue(raw:unknown,b:R54Batch):CatalogueManifest{
 const manifest=catalogueManifestSchema.parse(raw);
 if(canonicalGuideSha(raw)!==b.catalogueSha||canonicalGuideSha(manifest)!==b.catalogueSha||manifest.ownerId!==b.ownerId||manifest.entries.length!==5)throw Error("Exact private authority manifest required.");
 for(const e of manifest.entries){
  const x=b.entries.find(r=>r.gameId===e.gameId&&r.bggId===e.bggId);
  if(!x||x.afterGuideSha!==e.guideSha||!!x.archiveConfigSha!==!!e.archives?.length)throw Error("Authority outside approved after-guide scope.");
  if(e.sources.some(s=>s.rulebookId!==r53ReferenceIdentity(s.gameId,s.id,s.sha256).id))throw Error("Authority references must bind exact R53 identities.");
 }
 if(manifest.entries.flatMap(e=>e.archives??[]).length!==1)throw Error("Expected one private archive.");
 return manifest;
}
export function assertR54Environment(env:NodeJS.ProcessEnv,target:R54Batch["target"]){
 if(env.MPG_R54_QUALIFICATION_OPERATOR!=="1"||env.MPG_R54_EXACT_DB_HOST!=="postgres"||env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||env.MPG_R54_LEARNING_OPERATOR!==undefined||env.MPG_R53_PRODUCTION_OPERATOR!==undefined||env.MPG_R51_RECIPE_ONLY!==undefined||env.MPG_R51_OPERATOR_INSTALL!==undefined)throw Error("Explicit R54-only offline qualification operator flags required.");
 let u:URL;try{u=new URL(env.DATABASE_URL??"");}catch{throw Error("Invalid private DB URL.");}
 if(u.protocol!=="postgresql:"||u.hostname!==target.host||u.port!==String(target.port)||u.pathname!=="/"+target.database||u.username!==target.username||!u.password||u.hash||Array.from(u.searchParams.keys()).some(k=>k!=="schema")||u.searchParams.getAll("schema").length>1||(u.searchParams.has("schema")&&u.searchParams.get("schema")!=="public")||env.MPG_R54_EXPECT_SYSTEM_ID!==target.systemId||env.RULEBOOKS_DIR!==target.storageRealpath)throw Error("Exact R54 DB and storage target required.");
}

const sharedSourceReviewSchema=z.strictObject({
 scope:z.string().min(1).max(2000),oldSourceSha:r53Sha,newSourceSha:r53Sha,guideSha:r53Sha,packSha:r53Sha,gameId:r53Id,bggId:z.literal(248562),
 change:z.strictObject({id:z.literal("extensions"),before:z.literal("extensions"),after:z.null(),reason:z.string().min(1).max(3000)}),
 reviewedAnchors:z.array(z.strictObject({id:r53Id,module:z.enum(["legion","tezla"]),requires:z.array(z.unknown()),anchors:z.array(z.unknown()).min(1)})).length(8),
 localBindChecks:z.array(z.unknown()).length(125),assertions:z.literal(125),noLiveInstall:z.literal(true),
});
export type MkSharedSourceReview=z.infer<typeof sharedSourceReviewSchema>;
/** A single reviewed shared-source mapping correction, not a generic exception to
 * extension-source gating. Exact private original/corrected manifest hashes and
 * the reviewed guide/pack are bound in the batch; source book rows remain exact. */
export function assertMkSharedSourceCorrection(original:R53Sources,corrected:R53Sources,rawReview:unknown,input:R54Entry,entry:CatalogueManifest["entries"][number]):MkSharedSourceReview{
 const r=sharedSourceReviewSchema.parse(rawReview);
 if(input.bggId!==248562||entry.bggId!==248562||original.bggId!==248562||corrected.bggId!==248562||
  [original.gameId,corrected.gameId,entry.gameId,r.gameId].some(id=>id!==input.gameId)||
  r.oldSourceSha!==input.originalSourceConfigSha||r.newSourceSha!==input.sourceConfigSha||r.guideSha!==input.afterGuideSha||r.packSha!==entry.packSha)throw Error("MK shared source correction identity differs.");
 const src=original.sources.find(s=>s.id==="extensions");
 if(!src||src.gameId!==input.gameId||src.module!=="extensions"||src.printedPages!==28||src.physicalPages!==28||src.offset!==0)throw Error("MK shared publication identity differs.");
 const expected={...original,sources:original.sources.map(s=>s.id==="extensions"?{...s,module:null}:s)};
 if(!same(expected,corrected))throw Error("MK correction must only change exact shared source module.");
 return r;
}
export function assertMkSharedFragmentGates(pack:AuthorizedPack,review:MkSharedSourceReview){
 const projected=[];
 let legion=0,tezla=0;
 for(const c of pack.cards.filter(c=>c.review.status==="reviewed")){
  const ids=new Set(c.fragments.flatMap(f=>f.anchors));
  const anchors=pack.anchors.filter(a=>a.sourceId==="extensions"&&ids.has(a.id));
  if(!anchors.length)continue;
  if(c.module!=="legion"&&c.module!=="tezla")throw Error("MK shared booklet cannot prove non-specific extension card.");
  const mod=c.module,other=mod==="legion"?"tezla":"legion";
  const gate=(key:string,value:boolean)=>c.requires.some(r=>r.key===key&&r.values.length===1&&r.values[0]===value);
  if(!gate("module:"+mod,true)||!gate("module:"+other,false)||!gate("module:options",false))throw Error("MK shared source fragment lost individual module gate.");
  const pages=mod==="legion"?[5,6,8]:[20,21,22];
  if(anchors.some(a=>a.pages.some(p=>!pages.includes(p))))throw Error("MK shared booklet proof outside reviewed extension pages.");
  if(mod==="legion")legion+=anchors.length;else tezla+=anchors.length;
  projected.push({id:c.id,module:mod,requires:c.requires,anchors});
 }
 if(projected.length!==8||legion!==14||tezla!==13||!same(projected,review.reviewedAnchors))throw Error("MK exact reviewed shared-source card/anchor set differs.");
}
