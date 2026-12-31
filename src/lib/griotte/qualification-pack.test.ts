import { describe, expect, it } from "vitest";
import fixture from "../../../e2e/fixtures/guide-exemple.json";
import { rulesGuideSchema } from "@/lib/validation/rules-guide";
import { canonicalGuideSha, CONSULTATION_REGISTRY, type ConsultationPin } from "./consultation-pin";
import { authorizeQualificationPack,legacyQualificationPack,legacyQualifiedCard,qualificationGate,
  qualifiedFragments,qualificationNavigation,qualificationPackSchema,qualificationGuideValid,validQualificationFacts,
  type QualificationPack,type PackAuthority,type AuthorizedPack } from "./qualification-pack";

const digest=(char:string)=>char.repeat(64);
const guide=rulesGuideSchema.parse({...fixture,jeu:{...fixture.jeu,id:"demo"},
  sources:fixture.sources.map(s=>({...s,pages:6})),
  fiches:fixture.fiches.map(f=>({...f,pv:[]})),pointsAVerifier:[]});
const reviewed={status:"reviewed" as const,reviewSha:digest("a"),devSha:digest("b"),holdoutSha:digest("c")};
function sample():QualificationPack{
 const cards=guide.fiches.map((f,i)=>({
   id:f.id,theme:f.cat,module:"base",review:i===1?{status:"pending" as const}:reviewed,
   anchors:["ref-"+i],fragments:f.essentiel.slice(0,1).map((b,index)=>({level:"essentiel" as const,index,sha256:canonicalGuideSha(b),anchors:["ref-"+i]})),
   requires:[],links:i===0?[{target:"recolter",kind:"navigation" as const}]:[],
 }));
 return {format:"qualification-v1",edition:"demo-edition",guideId:"demo",gameBggId:123,guideSha:canonicalGuideSha(guide),
   sources:[{id:"livret",sha256:digest("d"),title:"Livret de règles fictif",printedPages:6,physicalPages:8,offset:2}],
   modules:["base","extra"],factions:[{id:"demo-faction",module:"extra"}],
   context:[{key:"joueurs",kind:"integer",min:2,max:4},{key:"mode",kind:"enum",values:["standard","alternate"]},{key:"module:extra",kind:"boolean"},{key:"faction:demo-faction",kind:"boolean"}],
   globalRequires:[],anchors:cards.map((_,i)=>({id:"ref-"+i,sourceId:"livret",section:"Clause "+i,pages:[i+2],precision:"atomic"})),cards};
}
function authority(p:QualificationPack):PackAuthority{return {edition:p.edition,guideId:p.guideId,gameBggId:p.gameBggId,guideSha:p.guideSha,packSha:canonicalGuideSha(p),sources:p.sources.map(s=>({id:s.id,sha256:s.sha256}))};}
function bind(p:QualificationPack){return authorizeQualificationPack(p,authority(p))!;}

describe("R44 closed qualification pack",()=>{
 it("binds exact edition/game/guide/source/digest, never self-authorization",()=>{
   const p=sample(), a=authority(p);
   expect(authorizeQualificationPack(p,a)).not.toBeNull();
   for(const changed of [{edition:"foreign"},{guideId:"foreign"},{gameBggId:456},{guideSha:digest("0")},{packSha:digest("1")},{sources:[]},{sources:[{id:"livret",sha256:digest("1")}]}]){
     expect(authorizeQualificationPack(p,{...a,...changed})).toBeNull();
   }
   const modified=sample();modified.cards[1].review=reviewed;
   expect(authorizeQualificationPack(modified,a)).toBeNull();
   expect(Object.isFrozen(bind(p).cards[0])).toBe(true);
   expect(qualificationGate(p as AuthorizedPack,"but-du-jeu",{}).state).toBe("incompatible");
 });
 it("rejects malformed, ambiguous and foreign metadata",()=>{
   const mutate:((p:QualificationPack)=>void)[]=[
    p=>{p.sources.push(p.sources[0]);},p=>{p.context.push(p.context[0]);},p=>{p.cards.push(p.cards[0]);},
    p=>{p.anchors.push(p.anchors[0]);},p=>{p.modules.push("base");},p=>{p.factions.push(p.factions[0]);},
    p=>{p.sources[0].physicalPages=7;},p=>{p.anchors[0].pages=[7];},p=>{p.anchors[0].pages=[2,2];},
    p=>{p.anchors[0].sourceId="foreign";},p=>{p.anchors[0].precision="legacy-reference";},
    p=>{p.context[0]={key:"joueurs",kind:"integer",min:5,max:2};},p=>{p.context[0]={key:"joueurs",kind:"boolean"};},
    p=>{p.context[1]={key:"mode",kind:"enum",values:["unknown"]};},
    p=>{p.context[1]={key:"mode",kind:"enum",values:["standard","standard"]};},
    p=>{p.context[2]={key:"module:foreign",kind:"boolean"};},p=>{p.context.push({key:"module:base",kind:"boolean"});},p=>{p.context[3]={key:"faction:foreign",kind:"boolean"};},
    p=>{p.context.push({key:"palier",kind:"legacy-slug"});},p=>{p.globalRequires=[{key:"mode",values:["bogus"]}];},
    p=>{p.globalRequires=[{key:"mode",values:["unknown"]}];},p=>{p.globalRequires=[{key:"mode",values:["standard"]},{key:"mode",values:["alternate"]}];},
    p=>{p.cards[0].anchors=["foreign"];},p=>{p.cards[0].fragments[0].anchors=["ref-2"];},
    p=>{p.cards[0].fragments.push(p.cards[0].fragments[0]);},p=>{p.cards[0].links[0].target="foreign";},
    p=>{p.cards[0].links.push(p.cards[0].links[0]);},p=>{p.cards[0].links.push({...p.cards[0].links[0],kind:"normative"});},
    p=>{p.cards[0].review={status:"legacy-h24"};},
    p=>{p.cards[0].review={...reviewed,holdoutSha:reviewed.devSha};},p=>{p.cards[0].fragments=[];},
    p=>{p.cards[0].module="extra";},p=>{p.cards[0].faction="demo-faction";},
   ];
   for(const change of mutate){const p=sample();change(p);expect(qualificationPackSchema.safeParse(p).success).toBe(false);expect(authorizeQualificationPack(p,authority(p))).toBeNull();}
   expect(qualificationPackSchema.safeParse({...sample(),unexpected:true}).success).toBe(false);
   const proto=JSON.parse(JSON.stringify(sample()).replace(/^{/,'{"__proto__":{"bad":true},'));
   expect(qualificationPackSchema.safeParse(proto).success).toBe(false);
   expect(qualificationPackSchema.safeParse({...sample(),context:[{key:"evil",kind:"boolean"}]}).success).toBe(false);
 });
 it("validates edition-closed fact vocabulary without coercion or guess",()=>{
   const p=bind(sample());
   for(const f of [{},{joueurs:2},{joueurs:"unknown"},{"module:extra":true},{"faction:demo-faction":"unknown"},{mode:"standard"}])expect(validQualificationFacts(p,f)).toBe(true);
   for(const f of [null,[],{joueurs:1},{joueurs:4.5},{joueurs:"3"},{joueurs:5},{mode:"other"},{profil:true},{"module:foreign":true},{"module:base":false},{"faction:foreign":true},JSON.parse('{"__proto__":{}}'),Object.create({joueurs:3})])expect(validQualificationFacts(p,f)).toBe(false);
 });
 it("pending/blocked or missing cards cannot expose; navigation never grants permission",()=>{
   const p=bind(sample());
   expect(qualificationGate(p,"but-du-jeu",{}).state).toBe("compatible");
   expect(qualifiedFragments(p,"but-du-jeu",{},guide)).toHaveLength(1);
   expect(qualificationGate(p,"recolter",{}).state).toBe("incompatible");
   expect(qualifiedFragments(p,"recolter",{},guide)).toBeNull();
   expect(qualificationNavigation(p,"but-du-jeu",{},guide)).toEqual([]);
   expect(qualificationGate(p,"unknown",{}).state).toBe("incompatible");
 });
 it("normative dependencies dominate navigation, explicit contradictions dominate unknown across graph",()=>{
   const p=sample();p.cards[0].links[0].kind="normative";
   expect(qualificationGate(bind(p),"but-du-jeu",{}).state).toBe("incompatible");
   p.cards[1].review=reviewed;
   p.cards[0].requires=[{key:"joueurs",values:[2,3]}];
   p.cards[1].requires=[{key:"mode",values:["standard"]}];
   const bound=bind(p);
   expect(qualificationGate(bound,"but-du-jeu",{})).toEqual({state:"inconnu",missing:["joueurs","mode"]});
   expect(qualificationGate(bound,"but-du-jeu",{mode:"alternate"}).state).toBe("incompatible");
   expect(qualificationGate(bound,"but-du-jeu",{joueurs:3,mode:"unknown"}).state).toBe("inconnu");
   expect(qualificationGate(bound,"but-du-jeu",{joueurs:3,mode:"standard"}).state).toBe("compatible");
   expect(qualificationGate(bound,"but-du-jeu",{"module:extra":false,"faction:demo-faction":true}).state).toBe("incompatible");
 });
 it("normative cycles terminate without ignoring review or requirements",()=>{
   const p=sample();p.cards[0].links[0].kind="normative";p.cards[1].review=reviewed;
   p.cards[1].links=[{target:"but-du-jeu",kind:"normative"}];p.cards[1].requires=[{key:"mode",values:["standard"]}];
   expect(qualificationGate(bind(p),"but-du-jeu",{}).state).toBe("inconnu");
   expect(qualificationGate(bind(p),"but-du-jeu",{mode:"alternate"}).state).toBe("incompatible");
   expect(qualificationGate(bind(p),"but-du-jeu",{mode:"standard"}).state).toBe("compatible");
 });
 it("refuses internally disjoint normative domains even if no fact has been supplied",()=>{
   const p=sample();p.globalRequires=[{key:"mode",values:["standard"]}];
   p.cards[0].requires=[{key:"mode",values:["alternate"]}];
   expect(qualificationGate(bind(p),"but-du-jeu",{})).toEqual({state:"incompatible",missing:[]});
   p.cards[0].requires=[{key:"joueurs",values:[2,3]}];p.cards[0].links[0].kind="normative";
   p.cards[1].review=reviewed;p.cards[1].requires=[{key:"joueurs",values:[4]}];
   p.cards[1].links=[{target:"but-du-jeu",kind:"normative"}];
   expect(qualificationGate(bind(p),"but-du-jeu",{})).toEqual({state:"incompatible",missing:[]});
   p.cards[1].requires=[{key:"joueurs",values:[3,4]}];
   expect(qualificationGate(bind(p),"but-du-jeu",{joueurs:3,mode:"standard"}).state).toBe("compatible");
   expect(qualificationGate(bind(p),"but-du-jeu",{}).state).toBe("inconnu");
 });
 it("binds fragments exactly and rejects undeclared inline or stale source",()=>{
   let p=sample();p.cards[0].fragments[0].sha256=digest("f");
   expect(qualifiedFragments(bind(p),"but-du-jeu",{},guide)).toBeNull();
   expect(qualificationGuideValid(bind(p),guide)).toBe(false);
   expect(qualificationGuideValid(bind(sample()),guide)).toBe(true);
   p=sample();p.cards[0].links=[];
   expect(qualifiedFragments(bind(p),"but-du-jeu",{},guide)).toBeNull();
   p=sample();p.cards[0].links[0].kind="normative";p.cards[1].review=reviewed;p.cards[1].fragments[0].sha256=digest("f");
   expect(qualifiedFragments(bind(p),"but-du-jeu",{},guide)).toBeNull();
   p=sample();p.sources[0].printedPages=5;
   expect(qualifiedFragments(bind(p),"but-du-jeu",{},guide)).toBeNull();
   expect(qualifiedFragments(bind(sample()),"but-du-jeu",{}, {...guide,statut:"valide"})).toBeNull();
 });
 it("reviewed scoped cards require explicit module and faction declarations",()=>{
   const p=sample();p.cards[2].module="extra";p.cards[2].faction="demo-faction";
   p.cards[2].requires=[{key:"module:extra",values:[true]}];
   expect(qualificationPackSchema.safeParse(p).success).toBe(false);
   p.cards[2].requires.push({key:"faction:demo-faction",values:[true]});
   expect(qualificationGate(bind(p),"fin-de-partie",{}).state).toBe("inconnu");
   expect(qualificationGate(bind(p),"fin-de-partie",{"module:extra":true,"faction:demo-faction":false}).state).toBe("incompatible");
   expect(qualificationGate(bind(p),"fin-de-partie",{"module:extra":true,"faction:demo-faction":true}).state).toBe("compatible");
 });
 it("separates faction setup method from global game mode",()=>{
   const p=sample();
   p.context.push({key:"setup-method",kind:"enum",values:["standard","cards"]});
   p.cards[0].requires=[{key:"setup-method",values:["standard"]}];
   const q=bind(p);
   expect(qualificationGate(q,"but-du-jeu",{mode:"alternate","setup-method":"standard"}).state).toBe("compatible");
   expect(qualificationGate(q,"but-du-jeu",{mode:"standard","setup-method":"cards"}).state).toBe("incompatible");
   expect(qualificationGate(q,"but-du-jeu",{mode:"standard"})).toEqual({state:"inconnu",missing:["setup-method"]});
   const bad=sample();bad.context.push({key:"setup-method",kind:"enum",values:["alternate"]});
   expect(qualificationPackSchema.safeParse(bad).success).toBe(false);
 });
 it("legacy adapter refuses unpinned guide and never admits an unlisted fiche",()=>{
   const pin={...CONSULTATION_REGISTRY.eclipse,guideId:"demo",guideSha:canonicalGuideSha(guide),sourceId:"livret",sourceTitle:"Livret de règles fictif",pages:6,tranche:{bases:["but-du-jeu"]}} as unknown as ConsultationPin;
   expect(legacyQualificationPack(pin,{...guide,statut:"valide"})).toBeNull();
   const pack=legacyQualificationPack(pin,guide)!;
   expect(pack.cards.map(c=>c.id)).toEqual(["but-du-jeu"]);
   expect(legacyQualifiedCard(pack,guide.fiches[0])).toBe(true);
   expect(legacyQualifiedCard(pack,guide.fiches[1])).toBe(false);
   expect(qualificationGate(pack,"but-du-jeu",{}).state).toBe("incompatible");
   expect(authorizeQualificationPack(pack,authority(pack))).toBeNull();
 });
});
