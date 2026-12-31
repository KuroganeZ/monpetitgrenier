import {describe,it,expect} from 'vitest';
import fixture from '../../../e2e/fixtures/guide-exemple.json';
import {rulesGuideSchema,type RulesGuide} from '@/lib/validation/rules-guide';
import {canonicalGuideSha,CONSULTATION_REGISTRY,type ConsultationPin} from './consultation-pin';
import {authorizeQualificationPack,qualificationPackSchema,qualificationGuideValid,qualifiedFragments,qualificationGate,qualificationNavigation,pvIsolationStatementSha,pvIsolationProposalValid,legacyQualificationPack,type QualificationPack,type PackAuthority} from './qualification-pack';
const hash=(c:string)=>c.repeat(64);
const review={status:'reviewed' as const,reviewSha:hash('a'),devSha:hash('b'),holdoutSha:hash('c')};
const boundary1='Les valeurs imprimées ne sont pas chiffrées dans cette consultation.';
const boundary2='Ce fragment ne détermine pas les valeurs ni les effets des pièces rares.';
const fixtureGuide=rulesGuideSchema.parse({...fixture,jeu:{...fixture.jeu,id:'demo'},sources:fixture.sources.map(s=>({...s,pages:6})),pointsAVerifier:[
 {id:'pv-values',titre:'Valeurs fictives non observées',texte:'Les valeurs rares ne sont pas fournies.',fiches:['recolter'],sources:['livret']},
 {id:'pv-rare',titre:'Effets rares inconnus',texte:'Les effets rares ne sont pas fournis.',fiches:['recolter'],sources:['livret']}
],fiches:fixture.fiches.map(f=>f.id==='recolter'?{...f,titre:'Le verger complet (toutes valeurs)',essentiel:[{t:'p',x:'**Récolter** : prenez la récolte. '+boundary1},{t:'p',x:'**Après la récolte** : rangez les pièces. '+boundary2}],detail:[{t:'p',x:'Question non résolue sur valeur rare.'},{t:'p',x:'Question non résolue sur effet rare.'}],liens:[],pv:['pv-values','pv-rare']}:({...f,pv:[],...(f.id==='but-du-jeu'?{essentiel:[{t:'p',x:'Voir [[recolter]].'}]}:{})}))});
function loc(f:RulesGuide['fiches'][number],level:'essentiel'|'detail',index:number){return {level,index,sha256:canonicalGuideSha(f[level][index])};}
function sample(g=structuredClone(fixtureGuide)):QualificationPack{
 const cards=g.fiches.map((f,i)=>({id:f.id,theme:f.cat,module:'base',review,anchors:['a-'+i],fragments:f.essentiel.slice(0,f.id==='recolter'?2:1).map((_,index)=>({...loc(f,'essentiel',index),anchors:['a-'+i]})),requires:f.id==='recolter'?[{key:'mode',values:['standard']}]:[],links:f.id==='but-du-jeu'?[{target:'recolter',kind:'navigation' as const}]:[]}));
 const p:QualificationPack={format:'qualification-v1',edition:'demo-edition',guideId:'demo',gameBggId:123,guideSha:canonicalGuideSha(g),sources:[{id:'livret',sha256:hash('d'),title:'Livret de règles fictif',printedPages:6,physicalPages:6,offset:0}],context:[{key:'mode',kind:'enum',values:['standard','alternate']}],globalRequires:[],modules:['base'],factions:[],anchors:cards.map((_,i)=>({id:'a-'+i,sourceId:'livret',section:'Clause fictive '+i,pages:[i+2],precision:'atomic'})),cards};
 const c=p.cards.find(c=>c.id==='recolter')!,f=g.fiches.find(f=>f.id===c.id)!;
 const iso={parentSha:canonicalGuideSha(f),projectionTitle:'Récolter',titleFragment:loc(f,'essentiel',0),exclusions:f.pv.flatMap((id,pointIndex)=>c.fragments.map((fr,idx)=>({pointId:id,pointSha:canonicalGuideSha(g.pointsAVerifier.find(p=>p.id===id)),fragment:loc(f,fr.level,fr.index),disposition:pointIndex===0?'unavailable-value-not-claimed' as const:'outside-selected-clause' as const,affected:pointIndex===0?[]:[loc(f,'detail',1)],justification:'Revue fictive séparée, point hors projection explicitement limité.',boundary:idx===0?boundary1:boundary2,anchors:fr.anchors,pointAnchors:[{sourceId:"livret",section:"Clause PV fictive",pages:[5]}]}))),scopeReviewSha:hash('e')};
 c.pvIsolation={...iso,statementSha:pvIsolationStatementSha(iso),scopeReviewStatementSha:pvIsolationStatementSha(iso)};return p;
}
const authority=(p:QualificationPack):PackAuthority=>({edition:p.edition,gameBggId:p.gameBggId,guideId:p.guideId,guideSha:p.guideSha,packSha:canonicalGuideSha(p),sources:p.sources.map(s=>({id:s.id,sha256:s.sha256}))});
const bind=(p:QualificationPack,overrides:Partial<PackAuthority>={})=>authorizeQualificationPack(p,{...authority(p),...overrides});
const card=(p:QualificationPack)=>p.cards.find(c=>c.id==='recolter')!;
const scope=(p:QualificationPack)=>card(p).pvIsolation!;
const resign=(p:QualificationPack)=>{const s=scope(p);s.statementSha=pvIsolationStatementSha(s);s.scopeReviewStatementSha=s.statementSha;};
function denied(p:QualificationPack,g=fixtureGuide){const a=bind(p);if(!a)return;expect(qualificationGuideValid(a,g)).toBe(false);expect(qualifiedFragments(a,'recolter',{mode:'standard'},g)).toBeNull();expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},g)).toEqual([]);}
// Deliberate synthetic guide mutation with a new guide digest and parent hash,
// but no new independent review of the affected PV statement.
function reGuide(g:RulesGuide,p:QualificationPack){p.guideSha=canonicalGuideSha(g);scope(p).parentSha=canonicalGuideSha(g.fiches.find(f=>f.id==='recolter'));resign(p);}

describe('R46C synthetic PV isolation only',()=>{
 it('admits exact selected blocks, never full parent, no PV text or unqualified link',()=>{
  const p=sample(),a=bind(p)!;expect(a).not.toBeNull();expect(qualificationGuideValid(a,fixtureGuide)).toBe(true);
  expect(qualifiedFragments(a,'recolter',{mode:'standard'},fixtureGuide)?.map(x=>x.block)).toEqual(fixtureGuide.fiches.find(f=>f.id==='recolter')!.essentiel);
  expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},fixtureGuide)).toEqual(['recolter']);
  expect(qualifiedFragments(a,'recolter',{},fixtureGuide)).toBeNull();expect(qualificationGate(a,'recolter',{}).state).toBe('inconnu');expect(qualifiedFragments(a,'recolter',{mode:'alternate'},fixtureGuide)).toBeNull();
  expect(qualifiedFragments(a,'recolter',{mode:'unknown'},fixtureGuide)).toBeNull();expect(qualificationNavigation(a,'but-du-jeu',{mode:'alternate'},fixtureGuide)).toEqual([]);
 });
 it('without explicit isolation remains refused, pending may record matrix without false review',()=>{
  const p=sample();delete card(p).pvIsolation;denied(p);
  const pending=sample();card(pending).review={status:'pending'};delete scope(pending).scopeReviewSha;delete scope(pending).scopeReviewStatementSha;const a=bind(pending)!;expect(a).not.toBeNull();expect(qualificationGuideValid(a,fixtureGuide)).toBe(true);expect(pvIsolationProposalValid(pending,'recolter',fixtureGuide)).toBe(true);expect(qualifiedFragments(a,'recolter',{mode:'standard'},fixtureGuide)).toBeNull();
  const absent=sample();delete scope(absent).scopeReviewSha;denied(absent);
  for(const s of [review.reviewSha,review.devSha,review.holdoutSha,scope(sample()).statementSha]){const bad=sample();scope(bad).scopeReviewSha=s;denied(bad);}
 });
 it('complete matrix for every PV and every fragment, reject unknown/duplicates/swapped ids',()=>{
  for(const change of [
   (p:QualificationPack)=>{scope(p).exclusions.pop();},
   (p:QualificationPack)=>{scope(p).exclusions[1].pointId='pv-unknown';},
   (p:QualificationPack)=>{scope(p).exclusions[1]=structuredClone(scope(p).exclusions[0]);},
   (p:QualificationPack)=>{scope(p).exclusions[1].pointId='pv-rare';},
   (p:QualificationPack)=>{scope(p).exclusions[0].pointSha=scope(p).exclusions[2].pointSha;},
   (p:QualificationPack)=>{scope(p).exclusions[1].fragment.index=0;},
   (p:QualificationPack)=>{scope(p).exclusions[1].fragment.sha256=hash('f');},
   (p:QualificationPack)=>{scope(p).exclusions[1].anchors=['a-2'];},
   (p:QualificationPack)=>{scope(p).exclusions[1].pointAnchors[0].sourceId='foreign';},
   (p:QualificationPack)=>{scope(p).exclusions[1].pointAnchors[0].pages=[7];},
   (p:QualificationPack)=>{scope(p).exclusions[1].pointAnchors.push(scope(p).exclusions[1].pointAnchors[0]);},
   (p:QualificationPack)=>{scope(p).exclusions[1].boundary='Réserve qui ne figure dans aucun bloc.';},
  ]){const p=sample();change(p);resign(p);denied(p);}
 });
 it('one affected selected fragment always blocks, even if other selected fragment unrelated',()=>{
  const p=sample(),f=fixtureGuide.fiches.find(f=>f.id==='recolter')!;
  scope(p).exclusions[2].affected=[loc(f,'essentiel',1)];resign(p);denied(p);
  const bad=sample();scope(bad).exclusions[2].affected[0].sha256=hash('f');resign(bad);denied(bad);
  const missing=sample();scope(missing).exclusions[2].affected=[];resign(missing);denied(missing);
 });
 it('justification, parent, title and source cannot be swapped unnoticed',()=>{
  const p=sample();scope(p).exclusions[0].justification='Autre justification non couverte par la déclaration signée.';denied(p);
  const stale=sample();scope(stale).exclusions[0].justification='Justification révisée avec ancienne preuve de revue.';scope(stale).statementSha=pvIsolationStatementSha(scope(stale));denied(stale);
  const q=sample();scope(q).parentSha=hash('f');resign(q);denied(q);
  const title=sample();scope(title).projectionTitle='Le verger complet (toutes valeurs)';resign(title);denied(title);
  const swap=sample();scope(swap).titleFragment=scope(swap).exclusions[1].fragment;scope(swap).projectionTitle='Après la récolte';resign(swap);denied(swap);
  const valid=sample();expect(bind(valid,{packSha:hash('f')})).toBeNull();expect(bind(valid,{guideSha:hash('f')})).toBeNull();expect(bind(valid,{sources:[{id:'livret',sha256:hash('f')}]})).toBeNull();expect(bind(valid,{edition:'other'})).toBeNull();
 });
 it('PV changed, duplicated, deleted or mismatched backlink invalidates even guide repin',()=>{
  for(const change of [
   (g:RulesGuide)=>{g.pointsAVerifier[0].texte+=' correction';},
   (g:RulesGuide)=>{g.pointsAVerifier[0].fiches=[];},
   (g:RulesGuide)=>{g.pointsAVerifier.push(structuredClone(g.pointsAVerifier[0]));},
   (g:RulesGuide)=>{g.pointsAVerifier[0].fiches.push('recolter');},
   (g:RulesGuide)=>{g.pointsAVerifier[0].sources=['wrong'];},
   (g:RulesGuide)=>{g.fiches.find(f=>f.id==='recolter')!.pv.push('pv-unknown');},
   (g:RulesGuide)=>{g.fiches.find(f=>f.id==='recolter')!.pv=['pv-values','pv-values'];},
   (g:RulesGuide)=>{g.fiches.find(f=>f.id==='recolter')!.pv=[];},
   (g:RulesGuide)=>{g.fiches.find(f=>f.id==='recolter')!.spoiler=true;},
  ]){const g=structuredClone(fixtureGuide),p=sample();change(g);reGuide(g,p);denied(p,g);}
  const g=structuredClone(fixtureGuide),p=sample();g.fiches.find(f=>f.id==='recolter')!.pv=[];delete card(p).pvIsolation;p.guideSha=canonicalGuideSha(g);denied(p,g);
 });
 it('block mutation, changed locator or absent boundary refuses even repin with recomputed hashes',()=>{
  const g=structuredClone(fixtureGuide),p=sample(),f=g.fiches.find(f=>f.id==='recolter')!;
  f.essentiel[1]={t:'p',x:'**Après la récolte** : ceci ne contient plus la réserve nécessaire.'};
  pulse(p,g,f);denied(p,g);
  function pulse(p:QualificationPack,g:RulesGuide,f:RulesGuide['fiches'][number]){const fr=loc(f,'essentiel',1);card(p).fragments[1]={...fr,anchors:card(p).fragments[1].anchors};for(const e of scope(p).exclusions)if(e.fragment.index===1)e.fragment=fr;reGuide(g,p);}
 });
 it('no outward links and no normative inbound to a partial PV card, navigation fact gated',()=>{
  const out=sample();card(out).links=[{target:'fin-de-partie',kind:'navigation'}];denied(out);
  const incoming=sample();incoming.cards[0].links[0].kind='normative';denied(incoming);
  const a=bind(sample())!;expect(qualificationNavigation(a,'but-du-jeu',{},fixtureGuide)).toEqual([]);expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},fixtureGuide)).toEqual(['recolter']);
  for(const label of ['Le verger complet (toutes valeurs)','Récolter']){const g=structuredClone(fixtureGuide);const f=g.fiches.find(f=>f.id==='but-du-jeu')!;f.essentiel=[{t:'p',x:'Voir [[recolter|'+label+']].'}];const p=sample(g),a=bind(p)!;expect(qualificationGuideValid(a,g)).toBe(false);expect(qualifiedFragments(a,'but-du-jeu',{mode:'standard'},g)).toBeNull();}

 });
 it('legacy format and absent overlays cannot acquire PV isolation or new parent coverage',()=>{
  const p=sample();p.format='legacy-h24';expect(qualificationPackSchema.safeParse(p).success).toBe(false);
  const pin={...CONSULTATION_REGISTRY.eclipse,guideId:'demo',guideSha:canonicalGuideSha(fixtureGuide),sourceId:'livret',sourceTitle:'Livret de règles fictif',pages:6,tranche:{bases:['fin-de-partie']}} as unknown as ConsultationPin;
  const legacy=legacyQualificationPack(pin,fixtureGuide)!;expect(legacy.cards.some(c=>c.id==='recolter')).toBe(false);expect(qualifiedFragments(legacy,'recolter',{},fixtureGuide)).toBeNull();
 });
});
