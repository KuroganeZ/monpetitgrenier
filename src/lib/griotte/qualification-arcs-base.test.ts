import {describe,expect,it} from "vitest";
import {CONSULTATION_REGISTRY,canonicalGuideSha} from "./consultation-pin";
import {arcsBaseQualificationValid,ARCS_BASE_REQUIRES,authorizeQualificationPack,qualificationGate,type QualificationPack} from "./qualification-pack";
import {consultationOperatorSchema,consultationRequestSchema,selectConsultationManifestEntry} from "@/lib/validation/griotte-consultation";
import {consultationPath} from "./consultation-view";
const pin=CONSULTATION_REGISTRY.arcs;
const sha=(s:string)=>s.repeat(64);
function make():QualificationPack {
  return {format:"qualification-v1",edition:pin.edition,guideId:pin.guideId,gameBggId:pin.bggId,guideSha:sha("a"),sources:[{id:pin.sourceId,title:pin.sourceTitle,sha256:pin.sourceSha,printedPages:24,physicalPages:24,offset:0}],modules:["base","options","campagne","lars"],factions:[],
    context:[{key:"joueurs",kind:"integer",min:2,max:4},{key:"mode",kind:"enum",values:["standard","heros-savoirs","campagne","lars"]},{key:"module:options",kind:"boolean"},{key:"module:campagne",kind:"boolean"},{key:"module:lars",kind:"boolean"},{key:"profil",kind:"boolean"}],
    globalRequires:ARCS_BASE_REQUIRES.map(x=>({key:x.key,values:[...x.values]})),
    anchors:[{id:"rule-a",sourceId:pin.sourceId,section:"Synthetic",pages:[8],precision:"atomic"}],
    cards:[{id:"synthetic",theme:"tour",module:"base",review:{status:"reviewed",reviewSha:sha("b"),devSha:sha("c"),holdoutSha:sha("d")},anchors:["rule-a"],fragments:[{level:"essentiel",index:0,sha256:sha("e"),anchors:["rule-a"]}],requires:[],links:[]}]};
}
function bind(p:QualificationPack){
  return authorizeQualificationPack(p,{edition:p.edition,guideId:p.guideId,gameBggId:p.gameBggId,guideSha:p.guideSha,packSha:canonicalGuideSha(p),sources:[{id:pin.sourceId,sha256:pin.sourceSha}]});
}
const good={joueurs:2,mode:"standard","module:options":false,"module:campagne":false,"module:lars":false,profil:true};
describe("Arcs base consultation scope",()=>{
 it("requires a real approved-pack identity and reviewed base card only",()=>{
  const p=make(),v=bind(p)!;
  expect(arcsBaseQualificationValid(v)).toBe(true);
  expect(arcsBaseQualificationValid(p as typeof v)).toBe(false);
  p.cards[0].review={status:"pending"};
  expect(arcsBaseQualificationValid(bind(p)!)).toBe(false);
 });
 it("refuses omissions and widening in global profile even with a synthetically authorized digest",()=>{
  for(const key of ARCS_BASE_REQUIRES.map(x=>x.key)){
   const p=make();p.globalRequires=p.globalRequires.filter(r=>r.key!==key);
   expect(arcsBaseQualificationValid(bind(p)!)).toBe(false);
  }
  for(const key of ["module:options","module:campagne","module:lars","profil"]){
   const p=make();p.globalRequires.find(r=>r.key===key)!.values=[true,false];
   expect(arcsBaseQualificationValid(bind(p)!)).toBe(false);
  }
  const p=make();p.globalRequires.find(r=>r.key==="mode")!.values=["standard","campagne"];
  expect(arcsBaseQualificationValid(bind(p)!)).toBe(false);
  for(const theme of ["campagne-actes","lars-actions","heros"]){
   const p=make();p.cards[0].theme=theme;
   expect(arcsBaseQualificationValid(bind(p)!)).toBe(false);
  }
 });
 it("rejects campaign or H&S contexts before exposing a rule",()=>{
  const p=bind(make())!;
  expect(qualificationGate(p,"synthetic",good).state).toBe("compatible");
  for(const key of Object.keys(good)){const f={...good} as Record<string,unknown>;delete f[key];expect(qualificationGate(p,"synthetic",f).state).toBe("inconnu");}
  for(const f of [{...good,mode:"campagne"},{...good,mode:"heros-savoirs"},{...good,mode:"lars"},{...good,profil:false},{...good,"module:campagne":true},{...good,joueurs:5}]){
   expect(qualificationGate(p,"synthetic",f).state).toBe("incompatible");
  }
  expect(qualificationGate(p,"future-unknown",good).state).toBe("incompatible");
 });
 it("recognizes exact Arcs route/edition, and never requires a legacy descriptor",()=>{
  expect(consultationPath("arcs")).toBe("/griotte/consulter/arcs");
  expect(consultationRequestSchema.safeParse({op:"descriptor",game:"arcs"}).success).toBe(true);
  const descriptor={edition:pin.edition,gameId:"arcs-fixture",version:sha("a"),packSha:sha("b")};
  expect(consultationRequestSchema.safeParse({op:"home",descriptor,facts:good}).success).toBe(true);
  delete (descriptor as Partial<typeof descriptor>).packSha;
  expect(consultationRequestSchema.safeParse({op:"home",descriptor,facts:good}).success).toBe(false);
 });
 it("supports exactly four authorities, denies shared book or game collisions and keeps unrelated Root",()=>{
  const entries=Object.values(CONSULTATION_REGISTRY).map((x,i)=>({edition:x.edition,gameId:"game-"+i,rulebookId:"book-"+i,guideSha:sha("a"),sourceSha:x.sourceSha}));
  const m=consultationOperatorSchema.parse({ownerId:"owner",guides:entries});
  expect(selectConsultationManifestEntry(m,pin.edition)?.edition).toBe(pin.edition);
  expect(consultationOperatorSchema.safeParse({ownerId:"owner",guides:[...entries,entries[0]]}).success).toBe(false);
  const collision=structuredClone(entries);
  const a=collision.find(e=>e.edition===pin.edition)!;
  const e=collision.find(e=>e.edition===CONSULTATION_REGISTRY.eclipse.edition)!;
  e.rulebookId=a.rulebookId;
  const c=consultationOperatorSchema.parse({ownerId:"owner",guides:collision});
  expect(selectConsultationManifestEntry(c,pin.edition)).toBeNull();
  expect(selectConsultationManifestEntry(c,e.edition)).toBeNull();
  expect(selectConsultationManifestEntry(c,CONSULTATION_REGISTRY.root.edition)).not.toBeNull();
 });
});
