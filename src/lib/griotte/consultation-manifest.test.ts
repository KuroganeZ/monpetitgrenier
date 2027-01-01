import { describe, expect, it } from "vitest";
import { consultationOperatorSchema, selectConsultationManifestEntry } from "@/lib/validation/griotte-consultation";

const editions=["root-vf-2023","eclipse-vf-base","eternal-vf-a-debutant"] as const;
const fixtures=editions.map((edition,i)=>({
  edition,gameId:"game-"+i,rulebookId:"book-"+i,guideSha:"a".repeat(64),sourceSha:"b".repeat(64),
}));
const ownerId="owner-test";
const fields=["edition","gameId","rulebookId"] as const;
type Entry=typeof fixtures[number];
function permutations<T>(xs:readonly T[]):T[][]{
  return xs.length<=1?[Array.from(xs)]:xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>i!==j)).map(t=>[x,...t]));
}
const parse=(guides:Entry[])=>consultationOperatorSchema.parse({ownerId,guides});
describe("consultation manifest scoped collision fail-closed",()=>{
 it("selects only the requested valid profile, regardless of ordering; legacy single retained",()=>{
  for(const order of permutations(fixtures)){
   const m=parse(order);
   for(const f of fixtures)expect(selectConsultationManifestEntry(m,f.edition)).toEqual({...f,ownerId});
  }
  const legacy=consultationOperatorSchema.parse({...fixtures[0],ownerId});
  expect(selectConsultationManifestEntry(legacy,editions[0])).toEqual({...fixtures[0],ownerId});
  expect(selectConsultationManifestEntry(legacy,editions[1])).toBeNull();
 });
 it("all 144 directed pair-field-permutation cases in 2/3 entries: both colliding profiles deny, independent third allowed",()=>{
  let cases=0;
  for(const size of [2,3]){
    for(let i=0;i<fixtures.length;i++)for(let j=i+1;j<fixtures.length;j++){
      const third=fixtures.findIndex((_,k)=>k!==i&&k!==j);
      for(const field of fields)for(const [from,to] of [[i,j],[j,i]] as const){
        const ids=size===2?[i,j]:[0,1,2];
        const entries=ids.map(k=>({...fixtures[k]}));
        const source=fixtures[from][field];
        const target=entries[ids.indexOf(to)];
        Object.assign(target,{[field]:source});
        for(const perm of permutations(entries)){
          const m=parse(perm);cases++;
          expect(selectConsultationManifestEntry(m,editions[i])).toBeNull();
          expect(selectConsultationManifestEntry(m,editions[j])).toBeNull();
          expect(selectConsultationManifestEntry(m,editions[third])).toEqual(size===3?{...fixtures[third],ownerId}:null);
        }
      }
    }
  }
  expect(cases).toBe(144);
 });
 it("collision chains deny every implicated entry and identical copies do not pick a winner",()=>{
  const chained=fixtures.map(x=>({...x}));chained[1].rulebookId=chained[0].rulebookId;chained[2].gameId=chained[1].gameId;
  for(const order of permutations(chained))for(const e of editions)expect(selectConsultationManifestEntry(parse(order),e)).toBeNull();
  const dup=parse([{...fixtures[0]},{...fixtures[0]},fixtures[2]]);
  expect(selectConsultationManifestEntry(dup,editions[0])).toBeNull();
  expect(selectConsultationManifestEntry(dup,editions[2])).toEqual({...fixtures[2],ownerId});
 });
 it("strict envelope and entry validation still reject malformed data globally",()=>{
  for(const bad of [
   {guides:fixtures},
   {ownerId,guides:[]},
   {ownerId,guides:[...fixtures,fixtures[0],fixtures[1]]},
   {ownerId,guides:[fixtures[0],{...fixtures[1],edition:"unreviewed"}]},
   {ownerId,guides:[fixtures[0],{...fixtures[1],ownerId:"another"}]},
   {ownerId,guides:[fixtures[0],{...fixtures[1],rulebookId:"../file"}]},
   {ownerId,guides:[fixtures[0],{...fixtures[1],guideSha:"fake"}]},
   {ownerId,guides:fixtures,unexpected:true},
  ])expect(consultationOperatorSchema.safeParse(bad).success).toBe(false);
 });
});

describe("R45 bounded optional qualification authority",()=>{
 it("accepts only a basename and exact hashes, keeps legacy entry valid",()=>{
   const q={packFile:"root-private.json",packSha:"c".repeat(64),legacyCompatibilitySha:"d".repeat(64)};
   const m=consultationOperatorSchema.parse({ownerId,guides:[{...fixtures[0],qualification:q},fixtures[1]]});
   expect(selectConsultationManifestEntry(m,editions[0])?.qualification).toEqual(q);
   expect(selectConsultationManifestEntry(m,editions[1])?.qualification).toBeUndefined();
   for(const packFile of ["../evil.json","/root.json","a/b.json","a\\b.json","https://bad.example/x.json","a..json","A.json","x.json.bak"]){
     expect(consultationOperatorSchema.safeParse({...fixtures[0],ownerId,qualification:{...q,packFile}}).success).toBe(false);
   }
   expect(consultationOperatorSchema.safeParse({...fixtures[0],ownerId,qualification:{...q,packSha:"not-a-hash"}}).success).toBe(false);
   expect(consultationOperatorSchema.safeParse({...fixtures[0],ownerId,qualification:{...q,extra:true}}).success).toBe(false);
 });
});
