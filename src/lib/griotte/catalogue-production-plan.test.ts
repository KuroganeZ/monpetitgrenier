import {describe,it,expect} from "vitest";
import {r53Batch, r53Archive, r53ReferenceIdentity, r53Sources, assertR53Environment, assertGuestStepsPreserved, assertR53Snapshot, R53_BGG_IDS} from "./catalogue-production-plan";
import {canonicalGuideSha} from "./consultation-pin";

const sha="a".repeat(64), other="b".repeat(64);
const target={host:"postgres" as const,port:5432 as const,database:"fixture",username:"fixture",systemId:"1234567",storageRealpath:"/data/rulebooks"};
const batch=()=>({
 format:"r53-production-v1",target,expectedSnapshotSha:sha,
 backup:{restoredSnapshotSha:sha,dump:{file:"fixture.dump",bytes:1,sha256:sha},rulebooks:{file:"fixture.tar",bytes:2,sha256:other}},
 entries:R53_BGG_IDS.map((bggId,i)=>({folder:"f"+i,gameId:"id"+i,bggId:bggId as number,guideId:"guide-"+i,editionText:"Fixture",expectedRevision:"absent",guideSha:sha,files:{guide:sha,learning:sha,manifest:sha,sources:sha,...(i===0?{archives:sha}:{})}})),
});
describe("R53 private operator has exact immutable boundaries",()=>{
 it("binds exactly five base identities and one archive",()=>{
  expect(r53Batch.safeParse(batch()).success).toBe(true);
  const a=batch();a.entries[1].gameId=a.entries[0].gameId;expect(r53Batch.safeParse(a).success).toBe(false);
  const b=batch();b.entries[0].bggId=1;expect(r53Batch.safeParse(b).success).toBe(false);
  const c=batch();c.entries[0].files.archives=undefined;expect(r53Batch.safeParse(c).success).toBe(false);
  const d=batch();d.entries[2].files.archives=sha;expect(r53Batch.safeParse(d).success).toBe(false);
 });
 it("requires restored snapshot and two distinct bounded backups",()=>{
  const a=batch();a.backup.restoredSnapshotSha=other;expect(r53Batch.safeParse(a).success).toBe(false);
  const b=batch();b.backup.dump.file=b.backup.rulebooks.file;expect(r53Batch.safeParse(b).success).toBe(false);
  const c=batch();c.backup.dump.file="../unsafe";expect(r53Batch.safeParse(c).success).toBe(false);
 });
 it("requires explicit private deployment host, db, storage and system identity",()=>{
  const env={NODE_ENV:"test" as const,MPG_R53_PRODUCTION_OPERATOR:"1",MPG_R53_EXACT_DB_HOST:"postgres",MPG_R53_EXPECT_SYSTEM_ID:target.systemId,RULEBOOKS_DIR:target.storageRealpath,DATABASE_URL:"postgresql://fixture:fixture@postgres:5432/fixture"};
  expect(()=>assertR53Environment(env,target)).not.toThrow();
  for(const name of ["MPG_R53_PRODUCTION_OPERATOR","MPG_R53_EXACT_DB_HOST","MPG_R53_EXPECT_SYSTEM_ID","RULEBOOKS_DIR","DATABASE_URL"] as const)expect(()=>assertR53Environment({...env,[name]:"invalid"},target)).toThrow();
  expect(()=>assertR53Environment({...env,MPG_R51_RECIPE_ONLY:"0"},target)).toThrow();
  expect(()=>assertR53Environment({...env,DATABASE_URL:env.DATABASE_URL+"?schema=shadow"},target)).toThrow();
  expect(()=>assertR53Environment({...env,DATABASE_URL:env.DATABASE_URL.replace("postgres:5432","other:5432")},target)).toThrow();
 });
 it("blocks unexpected guest removal, asserts immutable snapshot and source identities",()=>{
  expect(()=>assertGuestStepsPreserved("code",["old"],{premierePartie:{etapes:[{id:"old"}]}})).not.toThrow();
  expect(()=>assertGuestStepsPreserved("code",["old"],{})).toThrow();
  expect(()=>assertGuestStepsPreserved("code",["old"],{premierePartie:{etapes:[{id:"new"}]}})).toThrow();
  expect(()=>assertR53Snapshot(canonicalGuideSha({a:1}),{a:1})).not.toThrow();
  expect(()=>assertR53Snapshot(canonicalGuideSha({a:1}),{a:2})).toThrow();
  expect(r53ReferenceIdentity("id","source",sha)).not.toEqual(r53ReferenceIdentity("id","source",other));
  expect(r53ReferenceIdentity("id","source",sha).storedName).toMatch(/^griotte-reference-r53-[a-f0-9]{64}\.pdf$/);
 });
 it("only allows exact private PDF sources and non-rendered reproducible archive metadata",()=>{
  const source={id:"base",gameId:"g",filename:"fixture.pdf",title:"Fixture",sha256:sha,bytes:49*1024*1024,physicalPages:40,printedPages:38,offset:2,module:null};
  expect(r53Sources.safeParse({gameId:"g",bggId:1,sources:[source],unattached:[]}).success).toBe(true);
  expect(r53Sources.safeParse({gameId:"g",bggId:1,sources:[{...source,filename:"../fixture.pdf"}],unattached:[]}).success).toBe(false);
  expect(r53Sources.safeParse({gameId:"g",bggId:1,sources:[{...source,bytes:65*1024*1024}],unattached:[]}).success).toBe(false);
  const a={id:"errata",gameId:"g",kind:"html-snapshot",file:"fixture.html",title:"Fixture",url:"https://example.invalid/rules",capturedAt:"2026-01-01",sha256:sha,bytes:50,section:"Errata"};
  expect(r53Archive.safeParse(a).success).toBe(true);
  expect(r53Archive.safeParse({...a,file:"../fixture.html"}).success).toBe(false);
  expect(r53Archive.safeParse({...a,url:"http://example.invalid/rules"}).success).toBe(false);
  expect(r53Archive.safeParse({...a,bytes:3*1024*1024}).success).toBe(false);
 });
});
