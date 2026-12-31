import { describe,expect,it } from "vitest";
import {rootSetupQualificationValid,type QualificationCard,type QualificationPack} from "./qualification-pack";
import {matchDependencies} from "./consultation-policy";
import type {RulesGuide} from "@/lib/validation/rules-guide";

const req=(key:string,...values:string[])=>({key,values});
const reviewed={status:"reviewed" as const,reviewSha:"a".repeat(64),devSha:"b".repeat(64),holdoutSha:"c".repeat(64)};
const faction=(id:string,theme:string,requires:QualificationCard["requires"],declaredFaction: string|undefined=theme):QualificationCard=>({id,theme,module:"base",...(declaredFaction===undefined?{}:{faction:declaredFaction}),review:reviewed,anchors:[],fragments:[],requires,links:[]});
const global:QualificationCard={id:"cartes-de-mise-en-place",theme:"mise-en-place-avancee",module:"options",review:reviewed,anchors:[],fragments:[],requires:[req("setup-method","cards"),req("mode","alternate")],links:[]};
const old=faction("alliance-mise-en-place","alliance",[req("setup-method","standard")]);
const vb=faction("vagabond-mise-en-place","vagabond",[req("setup-method","standard")]);
const guide={fiches:[
  {id:old.id,cat:old.theme},{id:vb.id,cat:vb.theme},{id:global.id,cat:global.theme}
],categories:[{id:"alliance",faction:true},{id:"vagabond",faction:true},{id:"mise-en-place-avancee"}]} as Pick<RulesGuide,"fiches"|"categories">;
const ctx:QualificationPack["context"]=[{key:"setup-method",kind:"enum",values:["standard","cards"]},{key:"mode",kind:"enum",values:["standard","alternate"]}];
const pack=(cards:QualificationCard[],context:QualificationPack["context"]=ctx,globalRequires:QualificationPack["globalRequires"]=[])=>({cards,context,globalRequires});
describe("Root qualification: global card setup must not be classified as faction setup by ID suffix",()=>{
 it("keeps historical reviewed faction setup strictly standard",()=>{
   expect(rootSetupQualificationValid(pack([old,vb]),guide)).toBe(true);
   for(const requires of [[],[req("setup-method","cards")],[req("setup-method","standard","cards")]]){
     expect(rootSetupQualificationValid(pack([old,{...vb,requires}]),guide)).toBe(false);
   }
 });
 it("does not allow forged omission of the card faction to bypass the category-based guard",()=>{
   const impostor={...vb,requires:[req("setup-method","cards")]};
   delete impostor.faction;
   expect(rootSetupQualificationValid(pack([old,impostor]),guide)).toBe(false);
 });
 it("admits reviewed global advanced cards together with faction setup, with distinct requirements",()=>{
   expect(rootSetupQualificationValid(pack([old,vb,global]),guide)).toBe(true);
   for(const requires of [[],[req("setup-method","standard"),req("mode","alternate")],[req("setup-method","cards")],[req("setup-method","cards"),req("mode","standard")],[req("setup-method","standard","cards"),req("mode","alternate")]]){
     expect(rootSetupQualificationValid(pack([old,vb,{...global,requires}]),guide)).toBe(false);
   }
 });
 it("requires the same standard/cards context domain as before",()=>{
   expect(rootSetupQualificationValid(pack([old,vb,global],[]),guide)).toBe(false);
   expect(rootSetupQualificationValid(pack([old,vb,global],[{key:"setup-method",kind:"enum",values:["standard"]}]),guide)).toBe(false);
   expect(rootSetupQualificationValid(pack([old,vb,global],[{key:"setup-method",kind:"boolean"}]),guide)).toBe(false);
 });
 it("keeps pending and unrelated global documentary cards non-authoritative",()=>{
   expect(rootSetupQualificationValid(pack([{...global,review:{status:"pending"},requires:[]}],[]),guide)).toBe(true);
   expect(rootSetupQualificationValid(pack([{...global,id:"mise-en-place-standard",requires:[]}],[]),guide)).toBe(true);
 });
 it("does not infer an observation from the mode or method; actual dependency gating remains fail-closed",()=>{
   const dependencies=[{key:"mode" as const,values:["alternate"]},{key:"setup-method" as const,values:["cards"]}];
   expect(matchDependencies(dependencies,{}).state).toBe("inconnu");
   expect(matchDependencies(dependencies,{mode:"alternate"}).state).toBe("inconnu");
   expect(matchDependencies(dependencies,{"setup-method":"cards"}).state).toBe("inconnu");
   expect(matchDependencies(dependencies,{mode:"alternate","setup-method":"unknown"}).state).toBe("inconnu");
   expect(matchDependencies(dependencies,{mode:"standard","setup-method":"cards"}).state).toBe("incompatible");
   expect(matchDependencies(dependencies,{mode:"alternate","setup-method":"standard"}).state).toBe("incompatible");
   expect(matchDependencies(dependencies,{mode:"alternate","setup-method":"cards"}).state).toBe("compatible");
 });
});
