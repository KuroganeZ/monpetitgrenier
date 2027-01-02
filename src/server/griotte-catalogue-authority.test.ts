import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {createHash} from "node:crypto";
import {mkdtemp,writeFile,symlink,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import fixture from "../../e2e/fixtures/guide-exemple.json";
import {rulesGuideSchema} from "@/lib/validation/rules-guide";
import {canonicalGuideSha} from "@/lib/griotte/consultation-pin";
import {catalogueArticle,catalogueBrowse,approveCatalogue,type CatalogueManifest} from "@/lib/griotte/catalogue-authority";
import type {QualificationPack} from "@/lib/griotte/qualification-pack";
const m=vi.hoisted(()=>({game:vi.fn(),user:vi.fn(),guide:vi.fn(),book:vi.fn(),protect:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({db:{game:{findUnique:m.game},user:{findUnique:m.user}}}));
vi.mock("@/server/rules-guide",()=>({getRulesGuideWithConsultationRevision:m.guide}));
vi.mock("@/server/rulebooks",()=>({verifyRulebookForConsultation:m.book}));
vi.mock("@/server/griotte-raw-quarantine",()=>({rawRulesFamilyProtected:m.protect}));
import {catalogueScope} from "./griotte-catalogue-authority";
const h=(s:string)=>s.repeat(64);
let dir:string;
function makeFixture(){
 const g=rulesGuideSchema.parse({...fixture,formatVersion:"3",jeu:{...fixture.jeu,id:"demo",editionConnue:"Fictif"},sources:[{...fixture.sources[0],pages:6},{...fixture.sources[0],id:"supplement",titre:"Supplément fictif",pages:7}],fiches:fixture.fiches.map((f,i)=>({...f,pv:[],essentiel:i===0?[{t:"p",x:"Objectif fictif."}]:f.essentiel,refs:i===2?[{doc:"supplement",section:"Fin",pages:[6]}]:f.refs})),pointsAVerifier:[]});
 const sources=[{id:"livret",sha256:h("d"),title:g.sources[0].titre,printedPages:6,physicalPages:8,offset:2},{id:"supplement",sha256:h("e"),title:g.sources[1].titre,printedPages:7,physicalPages:7,offset:0}];
 const pack:QualificationPack={format:"qualification-v1",edition:"demo-edition",guideId:"demo",gameBggId:123,guideSha:canonicalGuideSha(g),sources,modules:["base","extra"],factions:[],context:[{key:"module:extra",kind:"boolean"}],globalRequires:[],anchors:[{id:"ref-0",sourceId:"livret",section:"But fictif",pages:[2],precision:"atomic"},{id:"ref-1",sourceId:"supplement",section:"Fin fictive",pages:[6],precision:"atomic"}],cards:[{id:"but-du-jeu",theme:"bases",module:"base",review:{status:"reviewed",reviewSha:h("a"),devSha:h("b"),holdoutSha:h("c")},anchors:["ref-0","ref-1"],fragments:[{level:"essentiel",index:0,sha256:canonicalGuideSha(g.fiches[0].essentiel[0]),anchors:["ref-0","ref-1"]}],requires:[{key:"module:extra",values:[true]}],links:[]}]};
 const manifest:CatalogueManifest={format:"catalogue-authority-v1",ownerId:"owner",entries:[{gameId:"game",bggId:123,guideId:"demo",edition:"demo-edition",editionText:"Fictif",guideSha:pack.guideSha,packFile:"demo.json",packSha:canonicalGuideSha(pack),prompts:[{key:"module:extra",label:"Extension active ?",help:"Vérifie le matériel."}],sources:sources.map((s,i)=>({...s,gameId:i===0?"game":"extension",module:i===0?null:"extra",rulebookId:"book-"+i,bytes:100+i}))}]};
 return {g,manifest,pack};
}
async function setup(){const d=makeFixture();await writeFile(path.join(dir,"catalogue.json"),JSON.stringify(d.manifest));await writeFile(path.join(dir,"demo.json"),JSON.stringify(d.pack));vi.stubEnv("MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA",canonicalGuideSha(d.manifest));m.game.mockImplementation(async ({where:{id}})=>id==="game"?{id,bggId:123,parentGameId:null,partedAt:null}:id==="extension"?{id,bggId:456,parentGameId:"game",partedAt:null}:null);m.user.mockResolvedValue({id:"owner"});m.guide.mockResolvedValue({guide:d.g,revision:h("9")});m.book.mockImplementation(async (_game,id,sha)=>({id,sha256:sha}));m.protect.mockResolvedValue(false);return d;}
beforeEach(async()=>{vi.resetAllMocks();dir=await mkdtemp(path.join(tmpdir(),"mpg-r51-"));vi.stubEnv("MPG_GRIOTTE_CATALOGUE_AUTHORITY","1");vi.stubEnv("MPG_GRIOTTE_CATALOGUE_DIR",dir);});
afterEach(async()=>{vi.unstubAllEnvs();await rm(dir,{recursive:true,force:true});});
describe("R51 operator filesystem and multisource scope",()=>{
 it("requires explicit flag, exact owner and registered game before DB access",async()=>{await setup();vi.stubEnv("MPG_GRIOTTE_CATALOGUE_AUTHORITY","0");expect(await catalogueScope("owner","game")).toBeNull();vi.stubEnv("MPG_GRIOTTE_CATALOGUE_AUTHORITY","1");expect(await catalogueScope("other","game")).toBeNull();expect(await catalogueScope("owner","foreign")).toBeNull();expect(m.game).not.toHaveBeenCalled();expect(m.book).not.toHaveBeenCalled();});
 it("reads exact private pack and both books, binds the two page mappings",async()=>{await setup();const s=await catalogueScope("owner","game");expect(s).not.toBeNull();expect(m.book.mock.calls).toEqual([["game","book-0",h("d"),100],["extension","book-1",h("e"),101]]);const result=catalogueArticle(s!,s!.revision,"but-du-jeu",{"module:extra":true});expect(result.status).toBe("article");if(result.status==="article")expect(result.proof).toMatchObject([{doc:"Livret de règles fictif",pdfPages:[4]},{doc:"Supplément fictif",pdfPages:[6]}]);});
 it("fails closed if source missing, extension detached or protected",async()=>{await setup();m.book.mockResolvedValueOnce({id:"book-0",sha256:h("d")}).mockResolvedValueOnce(null);expect(await catalogueScope("owner","game")).toBeNull();await setup();m.game.mockImplementation(async ({where:{id}})=>id==="game"?{id,bggId:123,parentGameId:null,partedAt:null}:{id,bggId:456,parentGameId:"other",partedAt:null});expect(await catalogueScope("owner","game")).toBeNull();await setup();m.protect.mockImplementation(async id=>id==="extension");expect(await catalogueScope("owner","game")).toBeNull();});
 it("R52 verifies a pinned HTML archive but exposes only safe metadata, never fake PDF proof or active content",async()=>{
  const d=await setup(),html=Buffer.from("<html><script>window.__syntheticDanger=1</script><p>archive fixture only</p></html>");
  const url="https://publisher.example/errata/",title="Errata web fictifs",g=rulesGuideSchema.parse({...d.g,sources:[...d.g.sources,{id:"errata-html",titre:title,fichier:url,role:"erratum"}]});
  d.pack.guideSha=canonicalGuideSha(g);const e=d.manifest.entries[0];e.guideSha=d.pack.guideSha;e.packSha=canonicalGuideSha(d.pack);
  e.archives=[{id:"errata-html",gameId:"game",kind:"html-snapshot",title,url,file:"errata-fixture.html",capturedAt:"2027-01-02",section:"Errata",bytes:html.length,sha256:createHash("sha256").update(html).digest("hex")}];
  await writeFile(path.join(dir,"catalogue.json"),JSON.stringify(d.manifest));await writeFile(path.join(dir,"demo.json"),JSON.stringify(d.pack));vi.stubEnv("MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA",canonicalGuideSha(d.manifest));m.guide.mockResolvedValue({guide:g,revision:h("9")});
  expect(await catalogueScope("owner","game")).toBeNull();await writeFile(path.join(dir,"errata-fixture.html"),html);
  const s=await catalogueScope("owner","game");expect(s).not.toBeNull();const browse=catalogueBrowse(s!,"",{"module:extra":true});expect(browse.status).toBe("catalogue");if(browse.status==="catalogue")expect(browse.archives).toEqual([{id:"errata-html",title,url,section:"Errata",capturedAt:"2027-01-02",status:"archive-only"}]);
  expect(JSON.stringify(browse)).not.toContain("syntheticDanger");expect(JSON.stringify(browse)).not.toContain("errata-fixture.html");
  const article=catalogueArticle(s!,s!.revision,"but-du-jeu",{"module:extra":true});expect(article.status).toBe("article");if(article.status==="article")expect(article.proof.every(p=>p.doc!==title)).toBe(true);
  expect(await catalogueScope("other","game")).toBeNull();
  await writeFile(path.join(dir,"errata-fixture.html"),Buffer.from(html.map((b,i)=>i===0?b^1:b)));expect(await catalogueScope("owner","game")).toBeNull();
  await rm(path.join(dir,"errata-fixture.html"));await writeFile(path.join(dir,"another.html"),html);await symlink(path.join(dir,"another.html"),path.join(dir,"errata-fixture.html"));expect(await catalogueScope("owner","game")).toBeNull();
  for(const bad of [{url:"javascript:alert(1)"},{url:"https://user:password@publisher.example/errata/"},{gameId:"extension"},{id:"livret"},{file:"../errata.html"},{capturedAt:"2026-02-31"}]){const badm=structuredClone(d.manifest);Object.assign(badm.entries[0].archives![0],bad);expect(approveCatalogue(badm,canonicalGuideSha(badm),"owner")).toBeNull();}
 });
 it("rejects symlinks, mutated data and changed guide revision",async()=>{const d=await setup();await rm(path.join(dir,"demo.json"));await writeFile(path.join(dir,"another.json"),JSON.stringify(d.pack));await symlink(path.join(dir,"another.json"),path.join(dir,"demo.json"));expect(await catalogueScope("owner","game")).toBeNull();await rm(path.join(dir,"demo.json"));await writeFile(path.join(dir,"demo.json"),JSON.stringify({...d.pack,gameBggId:999}));expect(await catalogueScope("owner","game")).toBeNull();await setup();m.guide.mockResolvedValueOnce({guide:d.g,revision:h("9")}).mockResolvedValueOnce({guide:d.g,revision:h("8")});expect(await catalogueScope("owner","game")).toBeNull();});
});
