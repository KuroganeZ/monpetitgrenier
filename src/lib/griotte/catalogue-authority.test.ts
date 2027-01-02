import {describe,it,expect} from "vitest";
import fixture from "../../../e2e/fixtures/guide-exemple.json";
import {rulesGuideSchema} from "@/lib/validation/rules-guide";
import {canonicalGuideSha} from "./consultation-pin";
import {approveCatalogue,catalogueEntry,bindCatalogueScope,catalogueArticle,catalogueBrowse,type CatalogueManifest,type BookReceipt,type LiveCatalogueIdentity,type ApprovedCatalogue,type CatalogueScope} from "./catalogue-authority";
import type {QualificationPack} from "./qualification-pack";
const h=(s:string)=>s.repeat(64);
const reviewed={status:"reviewed" as const,reviewSha:h("a"),devSha:h("b"),holdoutSha:h("c")};
function caseData(){
 const g=rulesGuideSchema.parse({...fixture,formatVersion:"3",jeu:{...fixture.jeu,id:"demo",editionConnue:"Édition fictive"},sources:[{...fixture.sources[0],pages:6},{...fixture.sources[0],id:"supplement",titre:"Supplément fictif",pages:7}],fiches:fixture.fiches.map((f,i)=>({...f,pv:[],refs:i===2?[{doc:"supplement",section:"Fin",pages:[6]}]:f.refs})),pointsAVerifier:[]});
 const sources=[{id:"livret",sha256:h("d"),title:g.sources[0].titre,printedPages:6,physicalPages:8,offset:2},{id:"supplement",sha256:h("e"),title:g.sources[1].titre,printedPages:7,physicalPages:7,offset:0}];
 const pack:QualificationPack={format:"qualification-v1",edition:"demo-edition",guideId:"demo",gameBggId:123,guideSha:canonicalGuideSha(g),sources,modules:["base","extra"],factions:[],context:[{key:"joueurs",kind:"integer",min:2,max:4},{key:"module:extra",kind:"boolean"}],globalRequires:[],anchors:g.fiches.map((f,i)=>({id:"ref-"+i,sourceId:i===2?"supplement":"livret",section:f.refs[0].section,pages:[f.refs[0].pages![0]],precision:"atomic"})),cards:g.fiches.map((f,i)=>({id:f.id,theme:f.cat,module:"base",review:i===1?{status:"pending"}:reviewed,anchors:["ref-"+i],fragments:f.essentiel.slice(0,1).map((b,index)=>({level:"essentiel",index,sha256:canonicalGuideSha(b),anchors:["ref-"+i]})),requires:i===2?[{key:"joueurs",values:[2,3]},{key:"module:extra",values:[true]}]:[],links:i===0?[{target:"recolter",kind:"navigation"}]:[]}))};
 const manifest:CatalogueManifest={format:"catalogue-authority-v1",ownerId:"owner",entries:[{gameId:"game",bggId:123,guideId:"demo",edition:"demo-edition",editionText:"Édition fictive",guideSha:pack.guideSha,packFile:"demo.json",packSha:canonicalGuideSha(pack),prompts:[{key:"joueurs",label:"Combien de joueurs ?",help:"Compte les participants."},{key:"module:extra",label:"Extension active ?",help:"Vérifie le matériel."}],sources:sources.map((s,i)=>({...s,gameId:i===0?"game":"extension",module:i===0?null:"extra",rulebookId:"book-"+i,bytes:100+i}))}]};
 const live:LiveCatalogueIdentity={gameId:"game",bggId:123,parentGameId:null,parted:false,protected:false,guideRevision:h("9"),guide:g};
 const books:BookReceipt[]=manifest.entries[0].sources.map(s=>({id:s.rulebookId,gameId:s.gameId,parentGameId:s.gameId==="game"?null:"game",parted:false,protected:false,sha256:s.sha256,bytes:s.bytes}));
 return {manifest,live,books,pack};
}
const approve=(m:CatalogueManifest)=>approveCatalogue(m,canonicalGuideSha(m),"owner")!;
function bind(){const d=caseData();const a=approve(d.manifest);return {d,a,s:bindCatalogueScope(a,d.live,d.pack,d.books)!};}
describe("R51 multi-source authority (synthetic only)",()=>{
 it("searches only approved body fragments; context prompt is adaptive, not full form",()=>{
  const {s}=bind();const base=catalogueBrowse(s,"étoiles",{});expect(base.status).toBe("catalogue");if(base.status==="catalogue")expect(base.items.map(x=>x.id)).toEqual(["but-du-jeu"]);
  const first=catalogueBrowse(s,"verger est vide",{});expect(first.status).toBe("catalogue");if(first.status==="catalogue"){expect(first.items).toEqual([]);expect(first.prompt?.key).toBe("joueurs");}
  const second=catalogueBrowse(s,"fin",{joueurs:2});if(second.status==="catalogue")expect(second.prompt?.key).toBe("module:extra");
  const third=catalogueBrowse(s,"fin",{joueurs:2,"module:extra":true});if(third.status==="catalogue"){expect(third.items.map(x=>x.id)).toEqual(["fin-de-partie"]);expect(third.prompt).toBeNull();}
  const pending=catalogueBrowse(s,"pommes",{});if(pending.status==="catalogue")expect(pending.items).toEqual([]);
 });
 it("pins exact operator manifest and owner; forged object can't select",()=>{const d=caseData();expect(approveCatalogue(d.manifest,canonicalGuideSha(d.manifest),"other")).toBeNull();expect(approveCatalogue(d.manifest,h("f"),"owner")).toBeNull();expect(catalogueEntry(d.manifest as ApprovedCatalogue,"game")).toBeNull();expect(catalogueEntry(approve(d.manifest),"foreign")).toBeNull();expect(Object.isFrozen(approve(d.manifest).entries[0].sources)).toBe(true);});
 it("rejects collisions and legacy families even with newly pinned digest",()=>{
 for(const tweak of [(m:CatalogueManifest)=>m.entries.push(m.entries[0]),(m:CatalogueManifest)=>m.entries[0].bggId=359871,(m:CatalogueManifest)=>m.entries[0].guideId="root",(m:CatalogueManifest)=>m.entries[0].sources[0].gameId="foreign",(m:CatalogueManifest)=>m.entries[0].sources[1].rulebookId="book-0",(m:CatalogueManifest)=>m.entries[0].sources[1].sha256=h("d"),(m:CatalogueManifest)=>m.entries[0].sources[0].offset=3]){const {manifest:m}=caseData();tweak(m);expect(approveCatalogue(m,canonicalGuideSha(m),"owner")).toBeNull();}
 });
 it("blocks missing or foreign PDFs, bytes/hash drift, other family or protected rows",()=>{
  const {d,a,s}=bind();expect(s).not.toBeNull();
  for(const bs of [d.books.slice(0,1),[...d.books,d.books[1]],d.books.map(b=>({...b,protected:true})),d.books.map(b=>({...b,parted:true})),d.books.map(b=>({...b,bytes:b.bytes+1})),d.books.map(b=>({...b,sha256:h("f")})),d.books.map(b=>({...b,parentGameId:"other"})),d.books.map(b=>({...b,gameId:"wrong"}))])expect(bindCatalogueScope(a,d.live,d.pack,bs)).toBeNull();
  for(const live of [{...d.live,protected:true},{...d.live,parted:true},{...d.live,parentGameId:"another"},{...d.live,bggId:124},{...d.live,gameId:"other"},{...d.live,guideRevision:"fake"}])expect(bindCatalogueScope(a,live,d.pack,d.books)).toBeNull();
  const changed=structuredClone(d.pack);changed.sources[1].offset=1;expect(bindCatalogueScope(a,d.live,changed,d.books)).toBeNull();
  // Even a newly re-pinned pack cannot use extension proof without the gate.
  const ungated=structuredClone(d.pack);ungated.cards[2].requires=ungated.cards[2].requires.filter(r=>r.key!=="module:extra");const repinned=structuredClone(d.manifest);repinned.entries[0].packSha=canonicalGuideSha(ungated);expect(bindCatalogueScope(approve(repinned),d.live,ungated,d.books)).toBeNull();
 });
 it("returns only reviewed fragments and exact source proof; gates unknown/contradiction, stale revision, forged scope",()=>{
  const {s}=bind();expect(s).not.toBeNull();expect(catalogueArticle(s,h("2"),"but-du-jeu",{})).toEqual({status:"changed"});expect(catalogueArticle({...s} as CatalogueScope,s.revision,"but-du-jeu",{})).toEqual({status:"blocked"});
  const base=catalogueArticle(s,s.revision,"but-du-jeu",{});expect(base.status).toBe("article");if(base.status==="article"){expect(base.proof).toMatchObject([{doc:"Livret de règles fictif",pages:[2],pdfPages:[4],sha256:h("d")}]);expect(base.body.essentiel).toHaveLength(1);}
  expect(catalogueArticle(s,s.revision,"recolter",{})).toEqual({status:"blocked"});
  for(const facts of [{},{joueurs:"unknown"},{joueurs:4}]){const result=catalogueArticle(s,s.revision,"fin-de-partie",facts);expect(result.status).toBe("withheld");expect(result).not.toHaveProperty("body");expect(result).not.toHaveProperty("title");}
  expect(catalogueArticle(s,s.revision,"fin-de-partie",{joueurs:99})).toEqual({status:"blocked"});
  expect(catalogueArticle(s,s.revision,"fin-de-partie",{joueurs:2,"module:extra":false}).status).toBe("withheld");
  const ext=catalogueArticle(s,s.revision,"fin-de-partie",{joueurs:2,"module:extra":true});expect(ext.status).toBe("article");if(ext.status==="article"){expect(ext.proof).toMatchObject([{doc:"Supplément fictif",pages:[6],pdfPages:[6],sha256:h("e")}]);expect(ext.partial).toBe(true);}
 });
});


describe("R55 repli documentaire uniquement (fixture fictive R51)",()=>{
 it("préserve résultat littéral et prompt exact, expose le repli comme suggestion",()=>{
  const {s}=bind();
  const exact=catalogueBrowse(s,"étoiles",{});expect(exact).not.toHaveProperty("approximate");
  const prompt=catalogueBrowse(s,"verger est vide",{});expect(prompt).toMatchObject({status:"catalogue",items:[],prompt:{key:"joueurs"}});expect(prompt).not.toHaveProperty("approximate");
  const suggest=catalogueBrowse(s,"But, étoiles ?",{});expect(suggest).toMatchObject({status:"catalogue",approximate:true,items:[{id:"but-du-jeu"}],prompt:null});
  if(suggest.status==="catalogue"){expect(Object.keys(suggest.items[0]).sort()).toEqual(["id","partial","theme","title"]);const a=catalogueArticle(s,suggest.revision,suggest.items[0].id,{});expect(a.status).toBe("article");if(a.status==="article")expect(a.proof).toMatchObject([{doc:"Livret de règles fictif",pages:[2],pdfPages:[4]}]);}
  expect(catalogueBrowse(s,"",{})).not.toHaveProperty("approximate");
 });
 it("refuse repli de cartes pending, non compatibles, inconnues, fragments non signés",()=>{
  const {s}=bind();
  for(const [query,facts] of [["récolter, pommes ?",{}],["fin, verger vide ?",{}],["fin, verger vide ?",{joueurs:4,"module:extra":true}],["fin, verger vide ?",{joueurs:2,"module:extra":false}],["égalité, pommes ?",{joueurs:2,"module:extra":true}]] as const){
   expect(catalogueBrowse(s,query,facts)).toMatchObject({status:"catalogue",items:[],prompt:null});
  }
  expect(catalogueBrowse(s,"fin, verger vide ?",{joueurs:2,"module:extra":true})).toMatchObject({status:"catalogue",approximate:true,items:[{id:"fin-de-partie"}],prompt:null});
  expect(catalogueBrowse(s,"But, étoiles ?",{joueurs:99})).toEqual({status:"blocked"});
  expect(catalogueBrowse({...s} as CatalogueScope,"But, étoiles ?",{})).toEqual({status:"blocked"});
 });
 it("exclut spoiler, contenu non signé et liens du score même si repinné",()=>{
  const d=caseData();d.live.guide.fiches[2].spoiler=true;
  d.pack.guideSha=canonicalGuideSha(d.live.guide);d.manifest.entries[0].guideSha=d.pack.guideSha;d.manifest.entries[0].packSha=canonicalGuideSha(d.pack);
  const scope=bindCatalogueScope(approve(d.manifest),d.live,d.pack,d.books)!;
  // Some validation versions reject spoiler cards in a reviewed pack; both
  // fail-closed paths are acceptable, never return its title.
  if(scope)expect(catalogueBrowse(scope,"fin, verger vide ?",{joueurs:2,"module:extra":true})).toMatchObject({status:"catalogue",items:[]});
  else expect(scope).toBeNull();
  const s=bind().s;expect(catalogueBrowse(s,"récolte, récolter ?",{})).toMatchObject({status:"catalogue",items:[],prompt:null});
 });
});


describe("R55B recherche de question libre — fixture fictive uniquement",()=>{
 const longQuestion=(keywords:string)=>"Bonjour, je voudrais savoir si tu pourrais m’expliquer précisément, si tu veux bien me dire, s’il te plaît : "+keywords+" ?";
 it("route une question longue compatible sans verdict, puis revalide l’article",()=>{
  const {s}=bind(),query=longQuestion("But étoiles");
  expect(query.length).toBeGreaterThan(100);
  const result=catalogueBrowse(s,query,{});
  expect(result).toMatchObject({status:"catalogue",approximate:true,items:[{id:"but-du-jeu"}],prompt:null});
  if(result.status==="catalogue"){
   expect(Object.keys(result.items[0]).sort()).toEqual(["id","partial","theme","title"]);
   expect(result).not.toHaveProperty("answer");
   expect(catalogueArticle(s,result.revision,result.items[0].id,{})).toMatchObject({status:"article"});
  }
 });
 it("ne recherche pas dans les projections inconnues, contradictoires ou pending et ne suggère aucun contexte",()=>{
  const {s}=bind(),query=longQuestion("fin verger vide");
  for(const obs of [{},{joueurs:2},{joueurs:4,"module:extra":true},{joueurs:2,"module:extra":false}]){
   expect(catalogueBrowse(s,query,obs)).toMatchObject({status:"catalogue",items:[],prompt:null});
  }
  expect(catalogueBrowse(s,query,{joueurs:2,"module:extra":true})).toMatchObject({status:"catalogue",approximate:true,items:[{id:"fin-de-partie"}],prompt:null});
  // Repeating a hidden literal beyond the original exact envelope does not
  // select a missing-context prompt or expose the candidate.
  expect(catalogueBrowse(s,"fin ".repeat(27),{})).toMatchObject({status:"catalogue",items:[],prompt:null});
  expect(catalogueBrowse(s,longQuestion("récolter pommes"),{})).toMatchObject({status:"catalogue",items:[],prompt:null});
  expect(catalogueBrowse(s,longQuestion("But étoiles"),{joueurs:99})).toEqual({status:"blocked"});
  expect(catalogueBrowse(s,"x".repeat(401),{})).toEqual({status:"blocked"});
  const injected=longQuestion("<script>secret test injection</script>");const clean=catalogueBrowse(s,injected,{});
  expect(clean).toMatchObject({status:"catalogue",items:[],prompt:null});expect(JSON.stringify(clean)).not.toContain("<script>");
 });
 it("aucune route si preuve modifiée ou scope inventé",()=>{
  const {d,a,s}=bind(),query=longQuestion("But étoiles");
  expect(bindCatalogueScope(a,d.live,d.pack,d.books.map(b=>({...b,sha256:h("f")})))).toBeNull();
  expect(catalogueBrowse({...s} as CatalogueScope,query,{})).toEqual({status:"blocked"});
 });
});
