// R53: no public route imports this operator. All five guides and reference
// rows commit atomically in one serializable transaction; immutable files first.
import "server-only";
import path from "node:path";
import {randomBytes} from "node:crypto";
import {mkdir} from "node:fs/promises";
import type {Prisma} from "@prisma/client";
import {z} from "zod";
import {db} from "@/lib/db";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {rulesGuideImportSchema,rulesGuideSchema,type RulesGuide} from "@/lib/validation/rules-guide";
import {guideLearningSchema,learningManifestSchema} from "@/lib/validation/guide-learning";
import {learningVisuals} from "@/lib/rules-guide/learning";
import {webpDimensions} from "@/lib/rules-guide/webp";
import {MAX_PRIVATE_ARCHIVE_BYTES} from "@/lib/griotte/catalogue-authority";
import {MAX_PRIVATE_REFERENCE_PDF_BYTES,MAX_RULEBOOKS_PER_GAME,MAX_UPLOAD_BYTES,isPdf} from "@/lib/validation/rulebook";
import {r53Batch,r53Id,r53Sha,r53Sources,r53Archive,r53Digest,r53ReferenceIdentity,
  assertR53Environment,assertGuestStepsPreserved,assertR53Snapshot,type R53Batch,type R53InputEntry,type R53Target,type R53Archive} from "@/lib/griotte/catalogue-production-plan";
import {rawRulesFamilyProtected} from "./griotte-raw-quarantine";
import {learningAssetName} from "./guide-learning-assets";
import {readR53GuideRow,installR53Guide,restoreR53Guide,type R53GuideRow} from "./rules-guide";
import {readR53BookRows,createR53BookRow,deleteR53BookRows,type R53BookRow} from "./rulebooks";
import {r53Directory,r53Read,r53Write,r53WriteJson,r53FileReceipt,r53Json,r53Publish,R53_MAX_JSON,R53_MAX_ASSET,R53_MAX_BATCH_BYTES} from "./catalogue-production-files";

const fail=(message:string):never=>{throw Error(message);};
type ReferenceInput={id:string;gameId:string;title:string;fileName:string;storedName:string;sizeBytes:number};
type Intent={relative:string;name:string;sha256:string;bytes:number;kind:"pdf"|"webp"};
type Candidate={entry:R53InputEntry;guide:RulesGuide;books:ReferenceInput[];archives:R53Archive[];intents:Intent[];familyIds:string[];totalBytes:number};
const MAX_BACKUP_BYTES=20*1024**3;
const MAX_PLAN_BYTES=64*1024*1024;
const hash=(v:unknown)=>canonicalGuideSha(v);
const order=<T>(items:T[],key:(item:T)=>string)=>items.sort((a,b)=>key(a).localeCompare(key(b),"en"));
const iso=z.string().datetime();
const guideRowSchema=z.strictObject({id:r53Id,gameId:r53Id,content:z.unknown(),updatedAt:iso,guestShareCode:z.string().nullable(),guestEtapes:z.array(z.string()),revision:r53Sha});
const bookRowSchema=z.strictObject({id:r53Id,gameId:r53Id,title:z.string(),fileName:z.string(),storedName:z.string(),sizeBytes:z.number().int().positive(),uploadedAt:iso});
const identitySchema=z.strictObject({id:r53Id,bggId:z.number().int().nullable(),name:z.string(),slug:z.string(),parentGameId:r53Id.nullable(),partedAt:iso.nullable()});
const snapshotSchema=z.strictObject({
  identities:z.array(identitySchema),guides:z.array(z.strictObject({gameId:r53Id,row:guideRowSchema.nullable()})),
  books:z.array(z.strictObject({row:bookRowSchema,sha256:r53Sha,bytes:z.number().int().positive()})),
});
type Snapshot=z.infer<typeof snapshotSchema>;
const planSchema=z.strictObject({
  format:z.literal("r53-private-plan-v1"),batch:r53Batch,before:snapshotSchema,
  backupRoot:z.string().min(1),installNonceSha:r53Sha,rollbackNonceSha:r53Sha,
  candidatesSha:r53Sha,
});
type Plan=z.infer<typeof planSchema>;
const committedSchema=z.strictObject({format:z.literal("r53-committed-v1"),planSha:r53Sha,after:snapshotSchema,afterSha:r53Sha,createdBookIds:z.array(r53Id),installedGameIds:z.array(r53Id)});
type Committed=z.infer<typeof committedSchema>;
const candidateMetadata=(candidates:Candidate[])=>candidates.map(c=>({
  entry:c.entry,guideSha:hash(c.guide),books:c.books,archives:c.archives,intents:c.intents,familyIds:c.familyIds,totalBytes:c.totalBytes,
}));
function same(a:unknown,b:unknown){return hash(a)===hash(b);}
async function verifyTarget(target:R53Target,client:Prisma.TransactionClient=db){
  assertR53Environment(process.env,target);
  await r53Directory(target.storageRealpath);
  // Fixed SQL, no interpolation or user-provided SQL.
  const rows=await client.$queryRawUnsafe<{database:string;username:string;port:number;systemId:string}[]>(
    'SELECT current_database()::text AS database,current_user::text AS username,inet_server_port()::int AS port,system_identifier::text AS "systemId" FROM pg_control_system()'
  );
  if(rows.length!==1||rows[0].database!==target.database||rows[0].username!==target.username||
    rows[0].port!==target.port||rows[0].systemId!==target.systemId)fail("Connected PostgreSQL identity differs.");
}
async function loadCandidate(root:string,entry:R53InputEntry,stage?:string):Promise<Candidate>{
  const prefix=entry.folder+"/";
  let totalBytes=0;
  async function get(rel:string,max:number,expected?:{sha256:string;bytes?:number}){
    const bytes=await r53Read(root,prefix+rel,max,expected);
    totalBytes+=bytes.length;
    if(totalBytes>R53_MAX_BATCH_BYTES)fail("Single candidate exceeds bound.");
    if(stage)await r53Write(stage,prefix+rel,bytes);
    return bytes;
  }
  const guideBytes=await get("guide.json",R53_MAX_JSON,{sha256:entry.files.guide});
  const learningBytes=await get("apprentissage.json",R53_MAX_JSON,{sha256:entry.files.learning});
  const manifestBytes=await get("manifest.json",R53_MAX_JSON,{sha256:entry.files.manifest});
  const sourcesBytes=await get("sources.json",100_000,{sha256:entry.files.sources});
  const guide=rulesGuideImportSchema.parse(r53Json(guideBytes));
  const pack=guideLearningSchema.parse(r53Json(learningBytes)),manifest=learningManifestSchema.parse(r53Json(manifestBytes));
  const sourceConfig=r53Sources.parse(r53Json(sourcesBytes));
  if(guide.formatVersion!=="3"||guide.jeu.id!==entry.guideId||guide.jeu.editionConnue!==entry.editionText||
    hash(guide)!==entry.guideSha||!guide.apprentissageV1||!same(pack,guide.apprentissageV1)||
    manifest.version!==pack.version||manifest.jsonSha256!==r53Digest(learningBytes)||manifest.jeu!==guide.jeu.nom||
    manifest.edition!==(guide.jeu.editionConnue??"non renseignée")||
    sourceConfig.gameId!==entry.gameId||sourceConfig.bggId!==entry.bggId)fail("Candidate or identity differs from approved manifest.");
  const visuals=learningVisuals(pack),assets=new Map(manifest.assets.map(a=>[a.assetId,a])),intents:Intent[]=[];
  if(assets.size!==manifest.assets.length||assets.size!==visuals.size)fail("Visual manifest differs.");
  let assetBytes=0;
  for(const [assetId,v] of visuals){
    const m=assets.get(assetId)??fail("Unknown asset.");
    const relative="assets/"+assetId+".webp";
    const bytes=await get(relative,R53_MAX_ASSET,{sha256:m.sha256,bytes:m.bytes});
    const dims=webpDimensions(bytes);
    if(!dims||dims.width!==v.largeur||dims.height!==v.hauteur||dims.width!==m.largeur||dims.height!==m.hauteur)fail("Visual dimensions differ.");
    assetBytes+=bytes.length;if(assetBytes>200*1024*1024)fail("Visual pack exceeds bound.");
    intents.push({relative:prefix+relative,name:learningAssetName(entry.gameId,pack.version,assetId),sha256:m.sha256,bytes:m.bytes,kind:"webp"});
  }
  const ids=[...sourceConfig.sources.map(s=>s.id),...sourceConfig.unattached.map(s=>s.id)];
  if(ids.length!==guide.sources.length||!guide.sources.every(s=>ids.includes(s.id)))fail("Source inventory differs.");
  const books:ReferenceInput[]=[];
  for(const source of sourceConfig.sources){
    const doc=guide.sources.find(s=>s.id===source.id);
    if(!doc||doc.titre!==source.title||doc.pages!==source.printedPages)fail("PDF source metadata differs.");
    const relative="books/"+source.filename,bytes=await get(relative,MAX_PRIVATE_REFERENCE_PDF_BYTES,{sha256:source.sha256,bytes:source.bytes});
    if(!isPdf(bytes))fail("Source is not a PDF.");
    const identity=r53ReferenceIdentity(source.gameId,source.id,source.sha256);
    books.push({...identity,gameId:source.gameId,title:source.title,fileName:source.filename,sizeBytes:source.bytes});
    intents.push({relative:prefix+relative,name:identity.storedName,sha256:source.sha256,bytes:source.bytes,kind:"pdf"});
  }
  const archives: R53Archive[] = [];
  if(entry.files.archives){
    const archived=z.array(r53Archive).length(1).parse(r53Json(await get("archives.json",100_000,{sha256:entry.files.archives})));
    for(const a of archived){
      const doc=guide.sources.find(s=>s.id===a.id);
      if(a.gameId!==entry.gameId||!sourceConfig.unattached.some(s=>s.id===a.id)||!doc||doc.titre!==a.title||doc.fichier!==a.url||doc.pages!==undefined)
        fail("Private archive source metadata differs.");
      await get("archives/"+a.file,MAX_PRIVATE_ARCHIVE_BYTES,{sha256:a.sha256,bytes:a.bytes});
      archives.push(a);
    }
  }
  if(sourceConfig.unattached.length!==archives.length)fail("Unattached source not backed by a verified private archive.");
  return {entry,guide,books:order(books,b=>b.id),archives,intents:order(intents,i=>i.name),
    familyIds:[...new Set([entry.gameId,...sourceConfig.sources.map(s=>s.gameId)])].sort(),totalBytes};
}
async function loadBatch(root:string,batch:R53Batch,stage?:string){
  const candidates:Candidate[]=[];let total=0;
  for(const entry of [...batch.entries].sort((a,b)=>a.bggId-b.bggId)){
    const c=await loadCandidate(root,entry,stage);
    total+=c.totalBytes;if(total>R53_MAX_BATCH_BYTES)fail("Batch exceeds bound.");
    candidates.push(c);
  }
  const names=candidates.flatMap(c=>c.intents.map(i=>i.name));
  const gameIds=candidates.flatMap(c=>c.familyIds);
  if(new Set(names).size!==names.length||new Set(gameIds).size!==gameIds.length)fail("Cross-game file or family collision.");
  return candidates;
}
async function snapshot(client:Prisma.TransactionClient,candidates:Candidate[],storage:string):Promise<Snapshot>{
  const identityIds=candidates.flatMap(c=>c.familyIds).sort();
  const identities=await client.game.findMany({where:{id:{in:identityIds}},select:{id:true,bggId:true,name:true,slug:true,parentGameId:true,partedAt:true},orderBy:{id:"asc"}});
  if(identities.length!==identityIds.length)fail("Batch game identity missing.");
  for(const c of candidates){
    for(const id of c.familyIds){
      const game=identities.find(g=>g.id===id)??fail("Game missing.");
      if(game.partedAt!==null||(id===c.entry.gameId?(game.bggId!==c.entry.bggId||game.parentGameId!==null):game.parentGameId!==c.entry.gameId)||
         await rawRulesFamilyProtected(id,client))fail("Target outside approved active game family.");
    }
  }
  const guides=[];
  for(const c of candidates)guides.push({gameId:c.entry.gameId,row:await readR53GuideRow(client,c.entry.gameId)});
  const books=[];
  for(const row of await readR53BookRows(client,identityIds)){
    if(!/^[a-zA-Z0-9-]+\.pdf$/.test(row.storedName))fail("Existing private book path invalid.");
    const receipt=await r53FileReceipt(storage,row.storedName,MAX_UPLOAD_BYTES);
    if(receipt.bytes!==row.sizeBytes)fail("Existing private book size differs.");
    books.push({row,...receipt});
  }
  return snapshotSchema.parse({identities:identities.map(g=>({...g,partedAt:g.partedAt?.toISOString()??null})),guides,books});
}
function beforeFor(s:Snapshot,c:Candidate){return s.guides.find(g=>g.gameId===c.entry.gameId)?.row??null;}
function assertExistingBook(s:Snapshot,c:Candidate,book:ReferenceInput){
  const prior=s.books.find(b=>b.row.id===book.id||b.row.storedName===book.storedName);
  if(!prior)return false;
  const {uploadedAt,...row}=prior.row;void uploadedAt;
  const intent=c.intents.find(i=>i.name===book.storedName)!;
  if(!same(row,book)||prior.sha256!==intent.sha256||prior.bytes!==intent.bytes)fail("Deterministic private reference conflicts.");
  return true;
}
async function classify(s:Snapshot,candidates:Candidate[],storage:string){
  const pending:Candidate[]=[];
  for(const c of candidates){
    const before=beforeFor(s,c);
    if((before?.revision??"absent")!==c.entry.expectedRevision)fail("Guide revision differs from approved input.");
    const existing=c.books.filter(b=>assertExistingBook(s,c,b));
    if(before&&hash(before.content)===hash(c.guide)){
      if(existing.length!==c.books.length)fail("Exact guide exists without the full exact reference set.");
      for(const i of c.intents)await r53FileReceipt(storage,i.name,i.bytes,{sha256:i.sha256,bytes:i.bytes});
      continue; // exact whole-game no-op only
    }
    if(existing.length)fail("Reference rows already installed for a different guide.");
    if(before){
      const parsed=rulesGuideSchema.safeParse(before.content);
      if(!parsed.success||parsed.data.apprentissageV1)fail("Existing invalid or learning guide cannot be replaced.");
      assertGuestStepsPreserved(before.guestShareCode,before.guestEtapes,c.guide);
    }
    for(const id of c.familyIds){
      const add=c.books.filter(b=>b.gameId===id).length;
      if(s.books.filter(b=>b.row.gameId===id).length+add>MAX_RULEBOOKS_PER_GAME)fail("Private reference row limit.");
    }
    pending.push(c);
  }
  return pending;
}
async function verifyBackup(root:string,batch:R53Batch){
  await r53Directory(root,true);
  for(const artifact of [batch.backup.dump,batch.backup.rulebooks]){
    await r53FileReceipt(root,artifact.file,MAX_BACKUP_BYTES,artifact);
  }
}
async function runSnapshot(candidates:Candidate[],storage:string){
  // Read an internally coherent preflight; apply repeats it inside its write transaction.
  return db.$transaction(tx=>snapshot(tx,candidates,storage),{isolationLevel:"RepeatableRead",maxWait:15_000,timeout:600_000});
}
function summarize(s:Snapshot,candidates:Candidate[]){
  return {snapshotSha:hash(s),entries:candidates.map(c=>({bggId:c.entry.bggId,revision:beforeFor(s,c)?.revision??"absent",guideSha:hash(c.guide),assets:c.intents.filter(i=>i.kind==="webp").length,pdfs:c.books.length}))};
}
export async function inspectR53(batchRoot:string,batchFile:string,packages:string){
  await r53Directory(batchRoot,true);await r53Directory(packages,true);
  const batch=r53Batch.parse(r53Json(await r53Read(batchRoot,batchFile,100_000)));
  await verifyTarget(batch.target);
  const candidates=await loadBatch(packages,batch);
  const s=await runSnapshot(candidates,batch.target.storageRealpath);
  return summarize(s,candidates); // no mutation or backup assertion; operator constructs the real restore receipt
}
export async function prepareR53(batchRoot:string,batchFile:string,packages:string,backupRoot:string,run:string){
  await r53Directory(batchRoot,true);await r53Directory(packages,true);
  const batch=r53Batch.parse(r53Json(await r53Read(batchRoot,batchFile,100_000)));
  await verifyTarget(batch.target);
  await verifyBackup(backupRoot,batch);
  const candidates=await loadBatch(packages,batch);
  const before=await runSnapshot(candidates,batch.target.storageRealpath);
  assertR53Snapshot(batch.expectedSnapshotSha,before);
  await classify(before,candidates,batch.target.storageRealpath);
  if(!path.isAbsolute(run)||path.resolve(run)!==run)fail("Expected canonical new run path.");
  await r53Directory(path.dirname(run),true);
  for(const root of [packages,backupRoot,batch.target.storageRealpath,batchRoot])
    if(run===root||run.startsWith(root+path.sep)||root.startsWith(run+path.sep))fail("Run directory must be a separate private sibling.");
  await mkdir(run,{mode:0o700});
  await r53Directory(run,true);
  const staged=await loadBatch(packages,batch,run);
  if(!same(candidateMetadata(candidates),candidateMetadata(staged)))fail("Candidate changed while staging.");
  const installNonce=randomBytes(32).toString("hex"),rollbackNonce=randomBytes(32).toString("hex");
  const plan:Plan={format:"r53-private-plan-v1",batch,before,backupRoot,
    installNonceSha:r53Digest(Buffer.from(installNonce)),rollbackNonceSha:r53Digest(Buffer.from(rollbackNonce)),
    candidatesSha:hash(candidateMetadata(staged))};
  await r53WriteJson(run,"plan.json",plan);
  const stored=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN_BYTES)));
  if(!same(stored,plan))fail("Private rollback snapshot verification failed.");
  return {status:"R53_PREPARED",...summarize(before,candidates),planSha:hash(stored),installNonce,rollbackNonce};
}
async function loadPlan(run:string,expect:string){
  await r53Directory(run,true);
  const plan=planSchema.parse(r53Json(await r53Read(run,"plan.json",MAX_PLAN_BYTES)));
  if(!r53Sha.safeParse(expect).success||hash(plan)!==expect)fail("Exact reviewed plan fingerprint required.");
  assertR53Snapshot(plan.batch.expectedSnapshotSha,plan.before);
  await verifyTarget(plan.batch.target);
  const candidates=await loadBatch(run,plan.batch);
  if(hash(candidateMetadata(candidates))!==plan.candidatesSha)fail("Immutable staged batch changed.");
  return {plan,candidates};
}
async function consume(run:string,file:string,nonce:string,expected:string){
  if(!r53Sha.safeParse(nonce).success||r53Digest(Buffer.from(nonce))!==expected)fail("One-time approval nonce required.");
  await r53WriteJson(run,file,{nonceSha:expected});
}
async function checkedAfter(tx:Prisma.TransactionClient,before:Snapshot,pending:Candidate[],all:Candidate[],storage:string){
  const after=await snapshot(tx,all,storage);
  if(!same(after.identities,before.identities))fail("Unexpected game identity changed.");
  for(const c of all){
    const a=beforeFor(after,c),b=beforeFor(before,c);
    if(!pending.includes(c)){
      if(!same(a,b))fail("Unexpected no-op guide changed.");
    }else if(!a||hash(a.content)!==hash(c.guide)||
      b&&(a.id!==b.id||a.guestShareCode!==b.guestShareCode||!same(a.guestEtapes,b.guestEtapes))||
      !b&&(a.guestShareCode!==null||a.guestEtapes.length))fail("Installed guide or guest identity differs.");
  }
  for(const old of before.books)if(!after.books.some(a=>same(a,old)))fail("Existing private book changed.");
  const created=pending.flatMap(c=>c.books);
  if(after.books.length!==before.books.length+created.length||
    pending.some(c=>c.books.some(b=>!assertExistingBook(after,c,b))))fail("Installed reference set differs.");
  return after;
}
export async function applyR53(run:string,expect:string,nonce:string){
  const {plan,candidates}=await loadPlan(run,expect);
  const storage=plan.batch.target.storageRealpath;
  await verifyBackup(plan.backupRoot,plan.batch);
  const fresh=await runSnapshot(candidates,storage);
  assertR53Snapshot(plan.batch.expectedSnapshotSha,fresh);
  const pending=await classify(fresh,candidates,storage);
  await consume(run,"install.consumed.json",nonce,plan.installNonceSha);
  for(const c of pending)for(const i of c.intents){
    const bytes=await r53Read(run,i.relative,i.bytes,{sha256:i.sha256,bytes:i.bytes});
    await r53Publish(storage,i.name,bytes,i.sha256);
  }
  const after=await db.$transaction(async tx=>{
    await verifyTarget(plan.batch.target,tx);
    const before=await snapshot(tx,candidates,storage);
    assertR53Snapshot(plan.batch.expectedSnapshotSha,before);
    const still=await classify(before,candidates,storage);
    if(!same(still.map(c=>c.entry.gameId),pending.map(c=>c.entry.gameId)))fail("Batch classification changed.");
    for(const c of pending)for(const i of c.intents)
      await r53FileReceipt(storage,i.name,i.bytes,{sha256:i.sha256,bytes:i.bytes});
    for(const c of pending){
      await installR53Guide(tx,c.entry.gameId,beforeFor(before,c) as R53GuideRow|null,c.guide);
      for(const b of c.books)await createR53BookRow(tx,b);
    }
    const after=await checkedAfter(tx,before,pending,candidates,storage);
    // Persist the exact proposed receipt before returning from the transaction.
    // If the process dies after commit, a CAS-checked rollback is still possible.
    // If commit fails, live snapshot differs; the receipt alone authorizes nothing.
    const receipt:Committed={format:"r53-committed-v1",planSha:expect,after,afterSha:hash(after),
      createdBookIds:pending.flatMap(c=>c.books.map(b=>b.id)),installedGameIds:pending.map(c=>c.entry.gameId)};
    await r53WriteJson(run,"committed.json",receipt);
    const stored=committedSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN_BYTES)));
    if(!same(stored,receipt))fail("Committed receipt verification failed.");
    return stored;
  },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
  const stored=after;
  return {status:pending.length?"R53_COMMITTED":"R53_NO_CHANGE",planSha:expect,afterSha:stored.afterSha,
    installedGames:pending.length,newBooks:stored.createdBookIds.length,
    references:candidates.map(c=>({bggId:c.entry.bggId,gameId:c.entry.gameId,guideSha:hash(c.guide),books:c.books,archives:c.archives}))};
}
export async function rollbackR53(run:string,expect:string,expectAfter:string,nonce:string){
  const {plan,candidates}=await loadPlan(run,expect);
  const storage=plan.batch.target.storageRealpath;
  await verifyBackup(plan.backupRoot,plan.batch);
  const receipt=committedSchema.parse(r53Json(await r53Read(run,"committed.json",MAX_PLAN_BYTES)));
  if(receipt.planSha!==expect||receipt.afterSha!==expectAfter||hash(receipt.after)!==expectAfter)fail("Exact committed receipt required.");
  const changed=candidates.filter(c=>receipt.installedGameIds.includes(c.entry.gameId));
  if(!same(changed.map(c=>c.entry.gameId),receipt.installedGameIds)||
    !same(changed.flatMap(c=>c.books.map(b=>b.id)),receipt.createdBookIds))fail("Rollback receipt contains unexpected identities.");
  await consume(run,"rollback.consumed.json",nonce,plan.rollbackNonceSha);
  const restored=await db.$transaction(async tx=>{
    await verifyTarget(plan.batch.target,tx);
    const live=await snapshot(tx,candidates,storage);
    assertR53Snapshot(expectAfter,live);
    const created=live.books.filter(b=>receipt.createdBookIds.includes(b.row.id)).map(b=>b.row);
    if(created.length!==receipt.createdBookIds.length)fail("Rollback reference rows absent.");
    for(const c of changed){
      const after=beforeFor(live,c)??fail("Rollback guide disappeared.");
      await restoreR53Guide(tx,c.entry.gameId,beforeFor(plan.before,c) as R53GuideRow|null,after as R53GuideRow);
    }
    await deleteR53BookRows(tx,created as R53BookRow[]);
    const check=await snapshot(tx,candidates,storage);
    assertR53Snapshot(plan.batch.expectedSnapshotSha,check);
    return check;
  },{isolationLevel:"Serializable",maxWait:15_000,timeout:600_000});
  await r53WriteJson(run,"rolled-back.json",{planSha:expect,restoredSha:hash(restored)});
  // Never unlink immutable published files: a crash/connection loss must not
  // corrupt any guide. They are private and unreferenced after rollback.
  return {status:"R53_ROLLED_BACK",restoredSha:hash(restored),privateUnreferencedFilesRetained:true};
}
