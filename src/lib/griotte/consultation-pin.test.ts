import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { canonicalGuideSha, rawGuideRevision } from "./consultation-pin";
import { consultationRequestSchema, consultationManifestSchema } from "@/lib/validation/griotte-consultation";
import { matchDependencies } from "./consultation-policy";

describe("guided consultation pin",()=>{
 it("sorts deeply but preserves arrays",()=>{
  expect(canonicalGuideSha({z:[1,{b:2,a:3}],a:"x"})).toBe(canonicalGuideSha({a:"x",z:[1,{a:3,b:2}]}));
  expect(canonicalGuideSha({a:[1,2]})).not.toBe(canonicalGuideSha({a:[2,1]}));
 });
 it("exact MCP row version includes timestamp",()=>{
  const row={content:{z:2,a:1},updatedAt:new Date("2026-12-30T00:00:00Z")};
  expect(rawGuideRevision(row)).toBe(createHash("sha256").update(JSON.stringify(row)).digest("hex"));
  expect(rawGuideRevision({...row,updatedAt:new Date("2026-12-31T00:00:00Z")})).not.toBe(rawGuideRevision(row));
 });
 it("strict requests reject excess keys or context guesses",()=>{
  const descriptor={gameId:"g",version:"a".repeat(64),edition:"root-vf-2023"};
  expect(consultationRequestSchema.safeParse({op:"article",id:"combat",descriptor,facts:{}}).success).toBe(true);
  for(const body of [{op:"article",id:"combat",descriptor,facts:{"faction:culte":"yes"}},{op:"article",id:"combat",descriptor,facts:{},text:"guess"},{op:"query",question:"combat"}])expect(consultationRequestSchema.safeParse(body).success).toBe(false);
  expect(consultationManifestSchema.safeParse({gameId:"g",rulebookId:"b",edition:"root-vf-2023",guideSha:"a".repeat(64),sourceSha:"b".repeat(64)}).success).toBe(false);
 });
 it("unknown != allowed and contradiction takes priority",()=>{
  const deps=[{key:"module:riviere" as const,values:[true]},{key:"faction:culte" as const,values:[true]}];
  expect(matchDependencies(deps,{})).toEqual({state:"inconnu",missing:["module:riviere","faction:culte"]});
  expect(matchDependencies(deps,{"faction:culte":false})).toEqual({state:"incompatible",missing:[]});
  expect(matchDependencies(deps,{"module:riviere":true,"faction:culte":true}).state).toBe("compatible");
 });
});

describe("R45 wire compatibility",()=>{
 it("keeps dynamic declared setup context behind a pack descriptor",()=>{
   const descriptor={gameId:"g",version:"a".repeat(64),edition:"root-vf-2023"};
   const facts={"setup-method":"standard","faction:alliance":true};
   const body={op:"article",id:"alliance-mise-en-place",descriptor,facts};
   expect(consultationRequestSchema.safeParse(body).success).toBe(false);
   expect(consultationRequestSchema.safeParse({...body,descriptor:{...descriptor,packSha:"b".repeat(64)}}).success).toBe(true);
   for(const bad of [{alien:true},JSON.parse('{"__proto__":{}}'),{"setup-method":{obj:true}},{"joueurs":2.5}]){
     expect(consultationRequestSchema.safeParse({...body,descriptor:{...descriptor,packSha:"b".repeat(64)},facts:bad}).success).toBe(false);
   }
 });
});
