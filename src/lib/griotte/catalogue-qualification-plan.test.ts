import {describe,it,expect} from "vitest";
import fixture from "../../../e2e/fixtures/guide-v2.json";
import learning from "../../../e2e/fixtures/learning-pack/apprentissage.json";
import {rulesGuideImportSchema,type RulesGuide} from "@/lib/validation/rules-guide";
import {canonicalGuideSha} from "./consultation-pin";
import {R53_BGG_IDS,r53ReferenceIdentity,type R53Sources} from "./catalogue-production-plan";
import {r54Batch,assertR54Delta,assertR54Catalogue,assertR54Environment,r54ValueSha,assertMkSharedSourceCorrection,assertMkSharedFragmentGates,type R54Delta,type R54Batch} from "./catalogue-qualification-plan";
import type {CatalogueManifest} from "./catalogue-authority";
import type {AuthorizedPack} from "./qualification-pack";

const sha="a".repeat(64),other="b".repeat(64);
const guide=()=>rulesGuideImportSchema.parse({...fixture,formatVersion:"3",apprentissageV1:learning});
const cardReceipt=(a:RulesGuide,b:RulesGuide,fields:R54Delta["cards"][number]["fields"],i=0):R54Delta=>({cards:[{id:a.fiches[i].id,beforeSha:canonicalGuideSha(a.fiches[i]),afterSha:canonicalGuideSha(b.fiches[i]),fields,review:"synthetic check"}],top:[]});
const pair=()=>{const a=guide(),b=structuredClone(a);b.fiches[0].titre="Titre fictif corrigé";return {a,b,d:cardReceipt(a,b,["titre"])};};
const makeBatch=()=>r54Batch.parse({
 format:"r54-private-qualification-v1",target:{host:"postgres",port:5432,database:"fixture",username:"fixture",systemId:"12345",storageRealpath:"/data/rulebooks"},expectedSnapshotSha:sha,
 backup:{restoredSnapshotSha:sha,dump:{file:"fixture.dump",bytes:1,sha256:sha},rulebooks:{file:"fixture.tar",bytes:1,sha256:other}},ownerId:"fixture-owner",catalogueFileSha:sha,catalogueSha:sha,
 entries:R53_BGG_IDS.map((bggId,i)=>({folder:"f"+i,gameId:"fixture-"+i,bggId,beforeGuideSha:sha,afterGuideSha:other,beforeRevision:sha,guideFileSha:sha,sourceConfigSha:sha,learningFileSha:sha,learningManifestFileSha:sha,...(i===0?{archiveConfigSha:sha}:{}),packFileSha:sha,delta:{cards:[],top:[]},...(bggId===248562?{originalSourceConfigSha:other,sourceBindingReviewSha:sha}:{})})),
});
function makeManifest(b:R54Batch):CatalogueManifest{
 return {format:"catalogue-authority-v1",ownerId:b.ownerId,entries:b.entries.map((e,i)=>({
  gameId:e.gameId,bggId:e.bggId,guideId:"fixture-"+i,edition:"edition-"+i,editionText:"Fixture",guideSha:e.afterGuideSha,packFile:"pack-"+i+".json",packSha:sha,prompts:[],
  sources:[{id:"fixture",gameId:e.gameId,module:null,rulebookId:r53ReferenceIdentity(e.gameId,"fixture",sha).id,sha256:sha,bytes:100,title:"Fixture",printedPages:5,physicalPages:6,offset:1}],
  ...(i===0?{archives:[{id:"errata",gameId:e.gameId,kind:"html-snapshot" as const,file:"fixture.html",title:"Fixture archive",url:"https://example.invalid/rules",capturedAt:"2026-01-01",sha256:other,bytes:10,section:"Errata"}]}:{})
 }))};
}
describe("R54 exact qualification delta (synthetic only)",()=>{
 it("permits explicitly hash-bound card edits only",()=>{
  const {a,b,d}=pair();expect(()=>assertR54Delta(a,b,d)).not.toThrow();
  expect(()=>assertR54Delta(a,b,{cards:[],top:[]})).toThrow();
  expect(()=>assertR54Delta(a,b,{...d,cards:[{...d.cards[0],fields:["detail"]}]})).toThrow();
  expect(()=>assertR54Delta(a,b,{...d,cards:[{...d.cards[0],afterSha:sha}]})).toThrow();
 });
 it("refuses learning, source, structure and identity changes even with valid card approval",()=>{
  for(const tweak of [(g:RulesGuide)=>g.apprentissageV1!.version="fixture-other",(g:RulesGuide)=>g.sources[0].titre="Other",(g:RulesGuide)=>g.jeu.id="other",(g:RulesGuide)=>g.fiches.reverse(),(g:RulesGuide)=>{g.fiches.pop();}]){
   const {a,b,d}=pair();tweak(b);expect(()=>assertR54Delta(a,b,d)).toThrow();
  }
 });
 it("preserves old links and spoiler protection even when exact changed card hash is approved",()=>{
  const a=guide();a.fiches[0].liens=[a.fiches[1].id];const b=structuredClone(a);b.fiches[0].liens=[];
  expect(()=>assertR54Delta(a,b,cardReceipt(a,b,["liens"]))).toThrow();
  const c=guide();c.fiches[0].spoiler=true;const e=structuredClone(c);e.fiches[0].spoiler=false;
  expect(()=>assertR54Delta(c,e,cardReceipt(c,e,["spoiler"]))).toThrow();
 });
 it("allows explicit additional card without moving/removing existing cards",()=>{
  const a=guide(),b=structuredClone(a);const c={...structuredClone(a.fiches[0]),id:"fixture-added",titre:"New synthetic card"};
  b.fiches.push(c);
  const d:R54Delta={cards:[{id:c.id,beforeSha:"absent",afterSha:canonicalGuideSha(c),fields:["added"],review:"synthetic addition"}],top:[]};
  expect(()=>assertR54Delta(a,b,d)).not.toThrow();
  expect(()=>assertR54Delta(a,b,{cards:[],top:[]})).toThrow();
 });
 it("allows only exact reviewed permitted top-level edits",()=>{
  const a=guide(),b=structuredClone(a);
  b.jeu.choixPerimetre="Synthetic scope" as unknown as typeof b.jeu.choixPerimetre;
  const d:R54Delta={cards:[],top:[{field:"choixPerimetre",beforeSha:r54ValueSha(a.jeu.choixPerimetre),afterSha:r54ValueSha(b.jeu.choixPerimetre),review:"explicit"}]};
  expect(()=>assertR54Delta(a,b,d)).not.toThrow();
  expect(()=>assertR54Delta(a,b,{cards:[],top:[]})).toThrow();
 });
 it("pins exact five-game authority, owner, source IDs, archives and after-guide hashes",()=>{
  const b=makeBatch(),m=makeManifest(b);b.catalogueSha=canonicalGuideSha(m);
  expect(assertR54Catalogue(m,b)).toEqual(m);
  for(const tweak of [(x:CatalogueManifest)=>x.ownerId="other",(x:CatalogueManifest)=>x.entries.pop(),(x:CatalogueManifest)=>{x.entries[1].sources[0].rulebookId="wrong";},(x:CatalogueManifest)=>{x.entries[0].archives=[];},(x:CatalogueManifest)=>{x.entries[1].guideSha=sha;}]){
   const x=structuredClone(m);tweak(x);const n={...b,catalogueSha:canonicalGuideSha(x)};expect(()=>assertR54Catalogue(x,n)).toThrow();
  }
 });
 it("keeps qualification operator and runtime activation strictly separate",()=>{
  const b=makeBatch(),e={NODE_ENV:"test" as const,MPG_R54_QUALIFICATION_OPERATOR:"1",MPG_R54_EXACT_DB_HOST:"postgres",MPG_R54_EXPECT_SYSTEM_ID:b.target.systemId,RULEBOOKS_DIR:b.target.storageRealpath,DATABASE_URL:"postgresql://fixture:fixture@postgres:5432/fixture"};
  expect(()=>assertR54Environment(e,b.target)).not.toThrow();
  for(const x of [{...e,MPG_GRIOTTE_CATALOGUE_AUTHORITY:"1"},{...e,MPG_R53_PRODUCTION_OPERATOR:"1"},{...e,MPG_R54_LEARNING_OPERATOR:"1"},{...e,MPG_R54_EXPECT_SYSTEM_ID:"wrong"},{...e,DATABASE_URL:"postgresql://fixture:fixture@other:5432/fixture"}])expect(()=>assertR54Environment(x,b.target)).toThrow();
 });

 it("preserves destination if inline navigation becomes an exact explicit link",()=>{
  const a=guide(),target=a.fiches[1].id;a.fiches[0].essentiel=[{t:"p",x:"Voir [["+target+"]]"}];a.fiches[0].liens=[];
  const b=structuredClone(a);b.fiches[0].essentiel=[{t:"p",x:"Voir la fiche."}];b.fiches[0].liens=[target];
  expect(()=>assertR54Delta(a,b,cardReceipt(a,b,["essentiel","liens"]))).not.toThrow();
  b.fiches[0].liens=[];expect(()=>assertR54Delta(a,b,cardReceipt(a,b,["essentiel"]))).toThrow();
 });
 it("allows only the three explicitly reviewed extension faction category moves",()=>{
  const a=guide();a.jeu.id="andromedas-edge";a.modules.push({id:"embrasement",titre:"Extension fictive"});a.categories.push({...a.categories[0],id:"factions",titre:"Factions fictives"});
  const ids=["nebulons-des-nuages","acolytes-de-lastre-noir","krawln"];
  for(let i=0;i<ids.length;i++){a.fiches[i].id=ids[i];a.fiches[i].cat="factions";}
  const b=structuredClone(a);b.categories.push({...a.categories.at(-1)!,id:"factions-embrasement",module:"embrasement",profils:true});for(let i=0;i<ids.length;i++)b.fiches[i].cat="factions-embrasement";
  const delta=(x:RulesGuide):R54Delta=>({cards:ids.map((id,i)=>({id,beforeSha:canonicalGuideSha(a.fiches[i]),afterSha:canonicalGuideSha(x.fiches[i]),fields:["cat"],review:"Synthetic reviewed category move"})),top:[{field:"categories",beforeSha:r54ValueSha(a.categories),afterSha:r54ValueSha(x.categories),review:"Synthetic exact extension category"}]});
  expect(()=>assertR54Delta(a,b,delta(b))).not.toThrow();
  const wrong=structuredClone(b);wrong.categories.at(-1)!.module="base";expect(()=>assertR54Delta(a,wrong,delta(wrong))).toThrow();
  const other=structuredClone(b);other.categories.push({...other.categories[0],id:"other"});expect(()=>assertR54Delta(a,other,delta(other))).toThrow();
  const missing=structuredClone(b);missing.fiches[0].cat="factions";expect(()=>assertR54Delta(a,missing,delta(missing))).toThrow();
 });

 it("allows only exact reviewed shared-parent MK booklet and individual gates",()=>{
  const b=makeBatch(),x=b.entries.find(e=>e.bggId===248562)!;
  const entry=makeManifest(b).entries.find(e=>e.bggId===248562)!;
  const book={id:"extensions",gameId:x.gameId,filename:"fixture.pdf",title:"Fixture shared source",sha256:sha,bytes:100,printedPages:28,physicalPages:28,offset:0,module:"extensions"};
  const original:R53Sources={gameId:x.gameId,bggId:248562,sources:[{...book,id:"base",filename:"base.pdf",module:null},book],unattached:[]};
  const corrected:R53Sources={...original,sources:original.sources.map(s=>s.id==="extensions"?{...s,module:null}:s)};
  const cards=[],anchors:{id:string;sourceId:string;section:string;pages:number[];precision:string}[]=[];
  for(const [mod,counts] of [["legion",[4,3,4,3]],["tezla",[3,3,4,3]]] as const)for(let k=0;k<counts.length;k++){
   const id=mod+"-"+k,other=mod==="legion"?"tezla":"legion";
   const as=Array.from({length:counts[k]},(_,i)=>({id:id+"-"+i,sourceId:"extensions",section:"Fixture",pages:[mod==="legion"?5:20],precision:"atomic"}));
   anchors.push(...as);cards.push({id,module:mod,review:{status:"reviewed"},requires:[{key:"module:"+mod,values:[true]},{key:"module:"+other,values:[false]},{key:"module:options",values:[false]}],fragments:[{anchors:as.map(a=>a.id)}]});
  }
  const pack={cards,anchors} as unknown as AuthorizedPack;
  const reviewedAnchors=cards.map(c=>({id:c.id,module:c.module,requires:c.requires,anchors:anchors.filter(a=>c.fragments[0].anchors.includes(a.id))}));
  const review={scope:"Synthetic shared source",oldSourceSha:x.originalSourceConfigSha,newSourceSha:x.sourceConfigSha,guideSha:x.afterGuideSha,packSha:entry.packSha,gameId:x.gameId,bggId:248562,change:{id:"extensions",before:"extensions",after:null,reason:"Synthetic reviewed delta"},reviewedAnchors,localBindChecks:Array(125).fill("fixture"),assertions:125,noLiveInstall:true};
  const accepted=assertMkSharedSourceCorrection(original,corrected,review,x,entry);
  expect(()=>assertMkSharedFragmentGates(pack,accepted)).not.toThrow();
  expect(()=>assertMkSharedSourceCorrection(original,{...corrected,sources:corrected.sources.map(s=>s.id==="extensions"?{...s,gameId:"foreign"}:s)},review,x,entry)).toThrow();
  expect(()=>assertMkSharedSourceCorrection(original,{...corrected,sources:corrected.sources.map(s=>s.id==="extensions"?{...s,sha256:other}:s)},review,x,entry)).toThrow();
  expect(()=>assertMkSharedSourceCorrection(original,corrected,{...review,packSha:other},x,entry)).toThrow();
  const unsafe=structuredClone(pack);unsafe.cards[0].requires=[];expect(()=>assertMkSharedFragmentGates(unsafe,accepted)).toThrow();
  const pages=structuredClone(pack);pages.anchors[0].pages=[19];expect(()=>assertMkSharedFragmentGates(pages,accepted)).toThrow();
 });
});
