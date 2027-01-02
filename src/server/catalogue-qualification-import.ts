// R54 private operator: no public endpoints and no runtime activation. All five
// reviewed guide edits commit together; immutable source/asset proofs are rechecked
// before and after the write. Authority files remain private until separately mounted.
import "server-only";
import {classifyPrivateRecovery,assertPrivateRecoveryNonce} from "@/lib/griotte/r54-recovery";
import {publishPrivateReceipt,recordPrivateRollbackIntent,writeIdempotentPrivateReceipt} from "./catalogue-recovery";
import path from "node:path";
import {randomBytes} from "node:crypto";
import {mkdir} from "node:fs/promises";
import type {Prisma} from "@prisma/client";
import {z} from "zod";
import {db} from "@/lib/db";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {rulesGuideImportSchema,type RulesGuide} from "@/lib/validation/rules-guide";
import {guideLearningSchema,learningManifestSchema} from "@/lib/validation/guide-learning";
import {learningVisuals} from "@/lib/rules-guide/learning";
import {MAX_UPLOAD_BYTES} from "@/lib/validation/rulebook";
import {approveCatalogue,bindCatalogueScope,MAX_PRIVATE_ARCHIVE_BYTES,type CatalogueEntry,type BookReceipt,type ArchiveReceipt} from "@/lib/griotte/catalogue-authority";
import {r53Digest,r53Id,r53Sha,r53Sources,r53Archive,r53ReferenceIdentity,type R53Sources,type R53Archive} from "@/lib/griotte/catalogue-production-plan";
import {r54Batch,assertR54Catalogue,assertR54Delta,assertR54Environment,assertMkSharedSourceCorrection,assertMkSharedFragmentGates,type MkSharedSourceReview,type R54Batch,type R54Entry} from "@/lib/griotte/catalogue-qualification-plan";
import {r53Directory,r53Read,r53Write,r53FileReceipt,r53Json,R53_MAX_JSON,R53_MAX_ASSET} from "./catalogue-production-files";
import {rawRulesFamilyProtected} from "./griotte-raw-quarantine";
import {learningAssetName} from "./guide-learning-assets";
import {readR53GuideRow,updateR54Guide,restoreR54Guide,type R53GuideRow} from "./rules-guide";
import {readR53BookRows} from "./rulebooks";

const fail=(m:string):never=>{throw Error(m)};
const hash=canonicalGuideSha;
const same=(a:unknown,b:unknown)=>hash(a)===hash(b);
const order=<T>(a:T[],k:(x:T)=>string)=>a.sort((x,y)=>k(x).localeCompare(k(y),"en"));
const MAX_PLAN=64*1024*1024,MAX_BACKUP=20*1024**3,MAX_PACK=2*1024*1024;
type Asset={name:string;sha256:string;bytes:number};
type Candidate={input:R54Entry;entry:CatalogueEntry;guide:RulesGuide;pack:unknown;sources:R53Sources;archives:R53Archive[];assets:Asset[];familyIds:string[];sharedSourceReview?:MkSharedSourceReview};
const iso=z.string().datetime();
const guideRow=z.strictObject({id:r53Id,gameId:r53Id,content:z.unknown(),updatedAt:iso,guestShareCode:z.string().nullable(),guestEtapes:z.array(z.string()),revision:r53Sha});
const bookRow=z.strictObject({id:r53Id,gameId:r53Id,title:z.string(),fileName:z.string(),storedName:z.string(),sizeBytes:z.number().int().positive(),uploadedAt:iso});
const gameRow=z.strictObject({id:r53Id,bggId:z.number().int().nullable(),name:z.string(),slug:z.string(),parentGameId:r53Id.nullable(),partedAt:iso.nullable()});
const assetReceipt=z.strictObject({name:z.string().regex(/^guide-[a-f0-9]{64}\.webp$/),sha256:r53Sha,bytes:z.number().int().positive()});
const snapshotSchema=z.strictObject({
 ownerId:r53Id,identities:z.array(gameRow),guides:z.array(guideRow),
 books:z.array(z.strictObject({row:bookRow,sha256:r53Sha,bytes:z.number().int().positive()})),
 assets:z.array(assetReceipt),
});
type Snapshot=z.infer<typeof snapshotSchema>;
const planSchema=z.strictObject({format:z.literal("r54-private-plan-v1"),batch:r54Batch,before:snapshotSchema,backupRoot:z.string().min(1),installNonceSha:r53Sha,rollbackNonceSha:r53Sha,candidatesSha:r53Sha});
type Plan=z.infer<typeof planSchema>;
const receiptSchema=z.strictObject({format:z.literal("r54-committed-v1"),planSha:r53Sha,after:snapshotSchema,afterSha:r53Sha,manifestSha:r53Sha});
const candidateSha=(cs:Candidate[])=>hash(cs.map(c=>({input:c.input,entry:c.entry,guideSha:hash(c.guide),packSha:hash(c.pack),assets:c.assets,sources:c.sources,archives:c.archives,familyIds:c.familyIds,sharedSourceReview:c.sharedSourceReview})));
function expectSnapshot(s:Snapshot,sha:string){if(!r53Sha.safeParse(sha).success||hash(s)!==sha)fail("R54 snapshot changed or restore differs.");}
async function target(b:R54Batch,client:Prisma.TransactionClient=db){
 assertR54Environment(process.env,b.target);await r53Directory(b.target.storageRealpath);
 const x=await client.$queryRawUnsafe<{database:string;username:string;port:number;systemId:string}[]>('SELECT current_database()::text AS database,current_user::text AS username,inet_server_port()::int AS port,system_identifier::text AS "systemId" FROM pg_control_system()');
 if(x.length!==1||x[0].database!==b.target.database||x[0].username!==b.target.username||x[0].port!==b.target.port||x[0].systemId!==b.target.systemId)fail("R54 DB identity differs.");
 if(await client.user.count()!==1||!await client.user.findUnique({where:{id:b.ownerId},select:{id:true}}))fail("R54 owner identity differs.");
}
async function load(root:string,b:R54Batch,stage?:string){
 let bytesRead=0;
 const read=async(rel:string,max:number,expected?:{sha256:string;bytes?:number})=>{
  const bytes=await r53Read(root,rel,max,expected);bytesRead+=bytes.length;if(bytesRead>128*1024*1024)fail("R54 input bound exceeded.");
  if(stage)await r53Write(stage,rel,bytes);return bytes;
 };
 const rawManifest=r53Json(await read("authority/catalogue.json",1_000_000,{sha256:b.catalogueFileSha}));
 const manifest=assertR54Catalogue(rawManifest,b),approved=approveCatalogue(rawManifest,b.catalogueSha,b.ownerId)??fail("R54 authority manifest refused.");
 const candidates:Candidate[]=[];
 for(const input of [...b.entries].sort((a,x)=>a.bggId-x.bggId)){
  const e=manifest.entries.find(x=>x.gameId===input.gameId)??fail("R54 entry missing.");
  const folder="packages/"+input.folder+"/";
  const guide=rulesGuideImportSchema.parse(r53Json(await read(folder+"guide.json",R53_MAX_JSON,{sha256:input.guideFileSha})));
  const learningBytes=await read(folder+"apprentissage.json",R53_MAX_JSON,{sha256:input.learningFileSha});
  const learning=guideLearningSchema.parse(r53Json(learningBytes));
  const lm=learningManifestSchema.parse(r53Json(await read(folder+"manifest.json",R53_MAX_JSON,{sha256:input.learningManifestFileSha})));
  if(hash(guide)!==input.afterGuideSha||e.guideSha!==input.afterGuideSha||guide.jeu.id!==e.guideId||guide.jeu.editionConnue!==e.editionText||!guide.apprentissageV1||!same(guide.apprentissageV1,learning)||lm.jsonSha256!==r53Digest(learningBytes)||lm.version!==learning.version||lm.jeu!==guide.jeu.nom||lm.edition!==guide.jeu.editionConnue)fail("R54 guide/learning identity differs.");
  const assets:Asset[]=[];
  const visuals=learningVisuals(learning),assetMap=new Map(lm.assets.map(a=>[a.assetId,a]));
  if(assetMap.size!==lm.assets.length||assetMap.size!==visuals.size)fail("R54 learning visual manifest differs.");
  for(const [id,v] of visuals){
   const a=assetMap.get(id)??fail("R54 visual missing.");
   if(v.largeur!==a.largeur||v.hauteur!==a.hauteur||a.bytes>R53_MAX_ASSET)fail("R54 visual metadata differs.");
   assets.push({name:learningAssetName(input.gameId,learning.version,id),sha256:a.sha256,bytes:a.bytes});
  }
  const sources=r53Sources.parse(r53Json(await read(folder+"sources.json",100_000,{sha256:input.sourceConfigSha})));
  if(sources.gameId!==input.gameId||sources.bggId!==input.bggId||sources.sources.length!==e.sources.length||sources.sources.length+sources.unattached.length!==guide.sources.length)fail("R54 source inventory differs.");
  let sharedSourceReview:MkSharedSourceReview|undefined;
  if(input.originalSourceConfigSha&&input.sourceBindingReviewSha){
   const original=r53Sources.parse(r53Json(await read(folder+"sources-r53.json",100_000,{sha256:input.originalSourceConfigSha})));
   const review=r53Json(await read(folder+"source-binding-correction.json",200_000,{sha256:input.sourceBindingReviewSha}));
   sharedSourceReview=assertMkSharedSourceCorrection(original,sources,review,input,e);
  }
  for(const s of sources.sources){
   const {filename, ...source}=s;void filename;
   const a=e.sources.find(x=>x.id===s.id)??fail("R54 source binding missing."),doc=guide.sources.find(x=>x.id===s.id)??fail("R54 source absent in guide.");
   if(doc.titre!==s.title||doc.pages!==s.printedPages)fail("R54 PDF source missing.");
   const {rulebookId,...ar}=a;
   if(rulebookId!==r53ReferenceIdentity(s.gameId,s.id,s.sha256).id||!same(ar,source))fail("R54 PDF identity or metadata differs.");
  }
  const archives:R53Archive[]=[];
  if(input.archiveConfigSha){
   const a=z.array(r53Archive).length(1).parse(r53Json(await read(folder+"archives.json",100_000,{sha256:input.archiveConfigSha})));
   if(!same(a,e.archives??[]))fail("R54 archive metadata differs.");
   for(const ar of a){
    if(!sources.unattached.some(s=>s.id===ar.id)||!guide.sources.some(s=>s.id===ar.id&&s.titre===ar.title&&s.fichier===ar.url&&s.pages===undefined))fail("R54 archive scope differs.");
    await read("authority/"+ar.file,MAX_PRIVATE_ARCHIVE_BYTES,{sha256:ar.sha256,bytes:ar.bytes});archives.push(ar);
   }
  }
  if(archives.length!==sources.unattached.length)fail("R54 unattached source not accounted for.");
  const pack=r53Json(await read("authority/"+e.packFile,MAX_PACK,{sha256:input.packFileSha}));
  if(hash(pack)!==e.packSha)fail("R54 qualification pack hash differs.");
  candidates.push({input,entry:e,guide,pack,sources,archives,assets:order(assets,x=>x.name),familyIds:[...new Set([input.gameId,...sources.sources.map(s=>s.gameId)])].sort(),sharedSourceReview});
 }
 const f=candidates.flatMap(c=>c.familyIds),a=candidates.flatMap(c=>c.assets.map(x=>x.name));
 if(new Set(f).size!==f.length||new Set(a).size!==a.length)fail("R54 cross-game identity collision.");
 return {candidates,approved};
}
type Loaded=Awaited<ReturnType<typeof load>>;
async function snapshot(tx:Prisma.TransactionClient,b:R54Batch,cs:Candidate[]):Promise<Snapshot>{
 await target(b,tx);
 const ids=cs.flatMap(c=>c.familyIds).sort();
 const games=await tx.game.findMany({where:{id:{in:ids}},select:{id:true,bggId:true,name:true,slug:true,parentGameId:true,partedAt:true},orderBy:{id:"asc"}});
 if(games.length!==ids.length)fail("R54 game identity missing.");
 for(const c of cs)for(const id of c.familyIds){
  const g=games.find(x=>x.id===id)??fail("R54 game missing.");
  if(g.partedAt!==null||(id===c.input.gameId?(g.bggId!==c.input.bggId||g.parentGameId!==null):g.parentGameId!==c.input.gameId)||await rawRulesFamilyProtected(id,tx))fail("R54 protected or out-of-scope family.");
 }
 const guides=[];
 for(const c of cs){const g=await readR53GuideRow(tx,c.input.gameId);if(!g)fail("R54 requires previous R53 guide.");guides.push(g);}
 const books=[];
 for(const row of await readR53BookRows(tx,ids)){
  if(!/^[a-zA-Z0-9-]+\.pdf$/.test(row.storedName))fail("R54 private PDF path invalid.");
  const rec=await r53FileReceipt(b.target.storageRealpath,row.storedName,MAX_UPLOAD_BYTES);
  if(rec.bytes!==row.sizeBytes)fail("R54 existing PDF size differs.");
  books.push({row,...rec});
 }
 const assets=[];
 for(const a of cs.flatMap(c=>c.assets)){
  const rec=await r53FileReceipt(b.target.storageRealpath,a.name,a.bytes,{sha256:a.sha256,bytes:a.bytes});
  assets.push({name:a.name,...rec});
 }
 return snapshotSchema.parse({ownerId:b.ownerId,identities:games.map(g=>({...g,partedAt:g.partedAt?.toISOString()??null})),guides,books,assets:order(assets,a=>a.name)});
}
function verify(s:Snapshot,l:Loaded,mode:"inspect"|"before"|"after"){
 for(const c of l.candidates){
  const r=s.guides.find(x=>x.gameId===c.input.gameId)??fail("R54 missing guide row.");
  const g=rulesGuideImportSchema.parse(r.content);
  if(mode!=="after"){
   if(hash(g)!==c.input.beforeGuideSha||(mode==="before"&&r.revision!==c.input.beforeRevision))fail("R54 exact previous guide/revision differs.");
   assertR54Delta(g,c.guide,c.input.delta);
  }else if(hash(g)!==c.input.afterGuideSha)fail("R54 after guide differs.");
  const bookReceipts:BookReceipt[]=[];
  for(const src of c.sources.sources){
   const id=r53ReferenceIdentity(src.gameId,src.id,src.sha256),row=s.books.find(b=>b.row.id===id.id)??fail("R54 source row missing.");
   const game=s.identities.find(x=>x.id===src.gameId)??fail("R54 source family missing.");
   if(row.row.gameId!==src.gameId||row.row.title!==src.title||row.row.fileName!==src.filename||row.row.storedName!==id.storedName||row.bytes!==src.bytes||row.sha256!==src.sha256)fail("R54 source differs from exact installed R53 reference.");
   bookReceipts.push({id:id.id,gameId:src.gameId,parentGameId:game.parentGameId,parted:false,protected:false,sha256:row.sha256,bytes:row.bytes});
  }
  const archives:ArchiveReceipt[]=c.archives.map(a=>({id:a.id,gameId:a.gameId,sha256:a.sha256,bytes:a.bytes}));
  const scope=bindCatalogueScope(l.approved,{gameId:c.input.gameId,bggId:c.input.bggId,parentGameId:null,parted:false,protected:false,guideRevision:r.revision,guide:mode==="after"?g:c.guide},c.pack,bookReceipts,archives);
  if(!scope||!scope.pack.cards.some(c=>c.review.status==="reviewed"))fail("R54 qualification scope refused or empty.");
  if(c.sharedSourceReview){if(!scope)fail("MK scope refused.");assertMkSharedFragmentGates(scope!.pack,c.sharedSourceReview);}
 }
}
const readSnapshot=(b:R54Batch,l:Loaded)=>db.$transaction(tx=>snapshot(tx,b,l.candidates),{isolationLevel:"RepeatableRead",maxWait:15_000,timeout:600_000});
function summary(s:Snapshot,l:Loaded){return {snapshotSha:hash(s),manifestSha:hash(l.approved),entries:l.candidates.map(c=>({bggId:c.input.bggId,revision:s.guides.find(g=>g.gameId===c.input.gameId)!.revision,guideSha:hash(rulesGuideImportSchema.parse(s.guides.find(g=>g.gameId===c.input.gameId)!.content)),assets:c.assets.length,pdfs:c.sources.sources.length,archives:c.archives.length}))}}
async function backup(root:string,b:R54Batch){await r53Directory(root,true);for(const x of [b.backup.dump,b.backup.rulebooks])await r53FileReceipt(root,x.file,MAX_BACKUP,x);}
export async function inspectR54(batchRoot:string,batchFile:string,packages:string){
 await r53Directory(batchRoot,true);await r53Directory(packages,true);
 const b=r54Batch.parse(r53Json(await r53Read(batchRoot,batchFile,2*1024*1024)));
 const l=await load(packages,b),s=await readSnapshot(b,l);verify(s,l,"inspect");return summary(s,l);
}
export async function prepareR54(batchRoot:string,batchFile:string,packages:string,backupRoot:string,run:string){
 await r53Directory(batchRoot,true);await r53Directory(packages,true);
 const b=r54Batch.parse(r53Json(await r53Read(batchRoot,batchFile,2*1024*1024)));
 await backup(backupRoot,b);
 const l=await load(packages,b),s=await readSnapshot(b,l);expectSnapshot(s,b.expectedSnapshotSha);verify(s,l,"before");
 if(!path.isAbsolute(run)||path.resolve(run)!==run)fail("R54 canonical new run path required.");
 await r53Directory(path.dirname(run),true);
 for(const root of [packages,backupRoot,b.target.storageRealpath,batchRoot])
  if(run===root||run.startsWith(root+path.sep)||root.startsWith(run+path.sep))fail("R54 separate private run directory required.");
 await mkdir(run,{mode:0o700});await r53Directory(run,true);
 const staged=await load(packages,b,run);if(candidateSha(staged.candidates)!==candidateSha(l.candidates))fail("R54 candidate changed during staging.");
 const installNonce=randomBytes(32).toString("hex"),rollbackNonce=randomBytes(32).toString("hex");
 const p:Plan={format:"r54-private-plan-v1",batch:b,before:s,backupRoot,installNonceSha:r53Digest(Buffer.from(installNonce)),rollbackNonceSha:r53Digest(Buffer.from(rollbackNonce)),candidatesSha:candidateSha(staged.candidates)};
 await publishPrivateReceipt(run,"plan.json",p);
 const stored=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN)));
 if(!same(stored,p))fail("R54 rollback snapshot verification failed.");
 return {status:"R54_PREPARED",...summary(s,l),planSha:hash(stored),installNonce,rollbackNonce};
}
async function plan(run:string,expected:string){
 await r53Directory(run,true);
 const p=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN)));
 if(!r53Sha.safeParse(expected).success||hash(p)!==expected)fail("Exact reviewed R54 plan SHA required.");
 expectSnapshot(p.before,p.batch.expectedSnapshotSha);
 await backup(p.backupRoot,p.batch);
 const l=await load(run,p.batch);if(candidateSha(l.candidates)!==p.candidatesSha)fail("R54 staged input changed.");
 return {p,l};
}
async function consume(run:string,file:string,nonce:string,sha:string){if(!r53Sha.safeParse(nonce).success||r53Digest(Buffer.from(nonce))!==sha)fail("R54 one-time nonce required.");await publishPrivateReceipt(run,file,{nonceSha:sha});}
function preserved(before:Snapshot,after:Snapshot){
 if(!same(before.identities,after.identities)||before.ownerId!==after.ownerId||!same(before.books,after.books)||!same(before.assets,after.assets)||before.guides.length!==after.guides.length)fail("R54 unrelated identity/source/asset changed.");
 for(const a of before.guides){const b=after.guides.find(x=>x.gameId===a.gameId);if(!b||a.id!==b.id||a.guestShareCode!==b.guestShareCode||!same(a.guestEtapes,b.guestEtapes))fail("R54 guest/share identity changed.");}
}
export async function applyR54(run:string,expected:string,nonce:string){
 const {p,l}=await plan(run,expected),fresh=await readSnapshot(p.batch,l);expectSnapshot(fresh,p.batch.expectedSnapshotSha);verify(fresh,l,"before");
 await consume(run,"install.consumed.json",nonce,p.installNonceSha);
 const rec=await db.$transaction(async tx=>{
  const before=await snapshot(tx,p.batch,l.candidates);expectSnapshot(before,p.batch.expectedSnapshotSha);verify(before,l,"before");
  for(const c of l.candidates)await updateR54Guide(tx,before.guides.find(g=>g.gameId===c.input.gameId)! as R53GuideRow,c.guide,c.input.delta);
  const after=await snapshot(tx,p.batch,l.candidates);preserved(before,after);verify(after,l,"after");
  const receipt={format:"r54-committed-v1" as const,planSha:expected,after,afterSha:hash(after),manifestSha:p.batch.catalogueSha};
  // Durable exact CAS rollback receipt before commit acknowledgement.
  await publishPrivateReceipt(run,"committed.json",receipt);
  const stored=receiptSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN)));if(!same(stored,receipt))fail("R54 commit receipt differs.");
  return stored;
 },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
 return {status:"R54_COMMITTED",afterSha:rec.afterSha,manifestSha:rec.manifestSha,guideCount:l.candidates.length,privateAuthorityDirectory:path.join(run,"authority"),runtimeActivation:false};
}
async function committedReceipt(run:string,p:Plan,expected:string){
 try{
  const receipt=receiptSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN)));
  if(receipt.planSha!==expected||receipt.manifestSha!==p.batch.catalogueSha||hash(receipt.after)!==receipt.afterSha)fail("Exact R54 post-state receipt required.");
  return receipt;
 }catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return null;throw e;}
}
/** Read-only recovery after lost acknowledgement/crash. A receipt is only an
 * intent until the actual snapshot proves the exact after-state. */
export async function inspectR54Recovery(run:string,expected:string){
 const {p,l}=await plan(run,expected),receipt=await committedReceipt(run,p,expected),live=await readSnapshot(p.batch,l);
 const state=classifyPrivateRecovery(hash(live),p.batch.expectedSnapshotSha,receipt?.afterSha);
 if(state==="before")verify(live,l,"before");
 if(state==="after"){preserved(p.before,live);verify(live,l,"after");}
 return {status:"R54_RECOVERY_"+state.toUpperCase(),liveSha:hash(live),receiptPresent:!!receipt,installRetry:state==="before"?"new-plan-only":false,rollbackRetry:state==="after"};
}
export async function rollbackR54(run:string,expected:string,afterSha:string,nonce:string){
 const {p,l}=await plan(run,expected),receipt=await committedReceipt(run,p,expected);
 assertPrivateRecoveryNonce(nonce,p.rollbackNonceSha);
 if(!receipt||receipt.afterSha!==afterSha)fail("Exact R54 post-state receipt required.");
 const result=await db.$transaction(async tx=>{
  const live=await snapshot(tx,p.batch,l.candidates),state=classifyPrivateRecovery(hash(live),p.batch.expectedSnapshotSha,afterSha);
  if(state==="before"){verify(live,l,"before");return {s:live,changed:false};}
  if(state!=="after")fail("R54 stale live state; rollback nonce retained, no mutation.");
  preserved(p.before,live);verify(live,l,"after");
  // Record exclusive intent only after exact CAS; exact retry is allowed if
  // a transient failure/crash left the live state unchanged.
  await recordPrivateRollbackIntent(run,nonce,p.rollbackNonceSha,expected,afterSha);
  for(const old of p.before.guides)await restoreR54Guide(tx,old as R53GuideRow,live.guides.find(g=>g.gameId===old.gameId)! as R53GuideRow);
  const s=await snapshot(tx,p.batch,l.candidates);expectSnapshot(s,p.batch.expectedSnapshotSha);verify(s,l,"before");return {s,changed:true};
 },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
 await writeIdempotentPrivateReceipt(run,result.changed?"rolled-back.json":"recovery-before-verified.json",{planSha:expected,restoredSha:hash(result.s)});
 return {status:result.changed?"R54_ROLLED_BACK":"R54_BEFORE_STATE_VERIFIED_NO_MUTATION",restoredSha:hash(result.s),runtimeActivation:false};
}
