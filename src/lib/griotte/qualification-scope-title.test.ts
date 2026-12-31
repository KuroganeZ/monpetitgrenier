import {describe,it,expect} from 'vitest';
import fixture from '../../../e2e/fixtures/guide-exemple.json';
import {rulesGuideSchema,type RulesGuide} from '@/lib/validation/rules-guide';
import {canonicalGuideSha,CONSULTATION_REGISTRY,type ConsultationPin} from './consultation-pin';
import {authorizeQualificationPack,qualificationPackSchema,qualificationGuideValid,qualifiedFragments,qualificationGate,qualificationNavigation,scopeTitleProposalValid,legacyQualificationPack,type QualificationPack,type PackAuthority} from './qualification-pack';

const hash=(c:string)=>c.repeat(64);
const review={status:'reviewed' as const,reviewSha:hash('a'),devSha:hash('b'),holdoutSha:hash('c')};
const g0=rulesGuideSchema.parse({...fixture,jeu:{...fixture.jeu,id:'demo'},sources:fixture.sources.map(s=>({...s,pages:6})),pointsAVerifier:[],
 fiches:fixture.fiches.map(f=>({...f,pv:[],...(f.id==='recolter'?{titre:'Parent non projeté',essentiel:[{t:'p',x:'Bloc hors projection.'}],detail:[{t:'p',x:'**Récolter** : prenez la récolte.'},{t:'p',x:'**Après la récolte** : rangez les pièces.'}],liens:[]}:f.id==='but-du-jeu'?{essentiel:[{t:'p',x:'Voir [[recolter]].'}]}:{})}))});
const loc=(f:RulesGuide['fiches'][number],level:'essentiel'|'detail',index:number)=>({level,index,sha256:canonicalGuideSha(f[level][index])});
function sample(g=structuredClone(g0)):QualificationPack{
 const cards=g.fiches.map((f,i)=>({id:f.id,theme:f.cat,module:'base',review,anchors:['a-'+i],fragments:(f.id==='recolter'?[loc(f,'detail',0),loc(f,'detail',1)]:[loc(f,'essentiel',0)]).map(l=>({...l,anchors:['a-'+i]})),requires:f.id==='recolter'?[{key:'mode',values:['standard']}]:[],links:f.id==='but-du-jeu'?[{target:'recolter',kind:'navigation' as const}]:[]}));
 const p:QualificationPack={format:'qualification-v1',edition:'demo-edition',guideId:'demo',gameBggId:123,guideSha:canonicalGuideSha(g),sources:[{id:'livret',sha256:hash('d'),title:'Livret de règles fictif',printedPages:6,physicalPages:6,offset:0}],context:[{key:'mode',kind:'enum',values:['standard','alternate']}],globalRequires:[],modules:['base'],factions:[],anchors:cards.map((_,i)=>({id:'a-'+i,sourceId:'livret',section:'Clause fictive '+i,pages:[i+2],precision:'atomic'})),cards};
 const c=card(p),f=g.fiches.find(x=>x.id===c.id)!;c.scopeTitle={title:'Récolter',fragment:loc(f,'detail',0)};return p;
}
const authority=(p:QualificationPack):PackAuthority=>({edition:p.edition,gameBggId:p.gameBggId,guideId:p.guideId,guideSha:p.guideSha,packSha:canonicalGuideSha(p),sources:p.sources.map(s=>({id:s.id,sha256:s.sha256}))});
const bind=(p:QualificationPack,overrides:Partial<PackAuthority>={})=>authorizeQualificationPack(p,{...authority(p),...overrides});
const card=(p:QualificationPack)=>p.cards.find(c=>c.id==='recolter')!;
function denied(p:QualificationPack,g=g0){const a=bind(p);if(!a)return;expect(qualificationGuideValid(a,g)).toBe(false);expect(qualifiedFragments(a,'recolter',{mode:'standard'},g)).toBeNull();expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},g)).toEqual([]);}
describe('R46E generic scopeTitle (fiction only)',()=>{
 it('binds exact first signed lead, preserves parent and exact projected content/proof',()=>{
  const p=sample(),a=bind(p)!;expect(a).not.toBeNull();expect(qualificationGuideValid(a,g0)).toBe(true);
  const fragments=qualifiedFragments(a,'recolter',{mode:'standard'},g0)!;expect(fragments.map(x=>x.block)).toEqual(g0.fiches.find(f=>f.id==='recolter')!.detail);
  expect(fragments.map(x=>x.fragment.anchors)).toEqual(card(p).fragments.map(x=>x.anchors));expect(a.cards.find(c=>c.id==='recolter')?.scopeTitle?.title).toBe('Récolter');expect(g0.fiches.find(f=>f.id==='recolter')?.titre).toBe('Parent non projeté');
  expect(qualifiedFragments(a,'recolter',{},g0)).toBeNull();expect(qualifiedFragments(a,'recolter',{mode:'alternate'},g0)).toBeNull();expect(qualifiedFragments(a,'recolter',{mode:'unknown'},g0)).toBeNull();
  expect(qualificationNavigation(a,'but-du-jeu',{},g0)).toEqual([]);expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},g0)).toEqual(['recolter']);expect(qualificationNavigation(a,'but-du-jeu',{mode:'alternate'},g0)).toEqual([]);
 });
 it('pending proposal cannot render and blocked title shape is refused',()=>{
  const p=sample();card(p).review={status:'pending'};expect(scopeTitleProposalValid(p,'recolter',g0)).toBe(true);const a=bind(p)!;expect(qualificationGuideValid(a,g0)).toBe(true);expect(qualificationGate(a,'recolter',{mode:'standard'}).state).toBe('incompatible');expect(qualifiedFragments(a,'recolter',{mode:'standard'},g0)).toBeNull();expect(qualificationNavigation(a,'but-du-jeu',{mode:'standard'},g0)).toEqual([]);
  card(p).scopeTitle!.title='Parent non projeté';expect(scopeTitleProposalValid(p,'recolter',g0)).toBe(false);card(p).review={status:'blocked',reason:'Fictif'};expect(bind(p)).toBeNull();
 });
 it('title spoof and markup rejected, changed first locator refused even with repin',()=>{
  for(const fake of ['Parent non projeté','Après la récolte','Récolter ','**Récolter**','[[recolter]]','==Récolter==','<b>Récolter</b>']){const p=sample();card(p).scopeTitle!.title=fake;denied(p);}
  const p=sample();card(p).scopeTitle!.fragment.sha256=hash('f');denied(p);
  const p2=sample();card(p2).scopeTitle!.fragment.index=1;card(p2).scopeTitle!.title='Après la récolte';denied(p2);
  const p3=sample();card(p3).fragments.reverse();card(p3).scopeTitle={title:'Après la récolte',fragment:loc(g0.fiches.find(f=>f.id==='recolter')!,'detail',1)};expect(bind(p3)).toBeNull();
  const p4=sample();card(p4).fragments.unshift({...loc(g0.fiches.find(f=>f.id==='recolter')!,'essentiel',0),anchors:card(p4).anchors});expect(bind(p4)).toBeNull();
 });
 it('repinned guide with changed signed block or changed first lead cannot reuse title',()=>{
  const g=structuredClone(g0),p=sample(),f=g.fiches.find(x=>x.id==='recolter')!;f.detail[0]={t:'p',x:'**Autre terme** : nouvel exemple.'};p.guideSha=canonicalGuideSha(g);denied(p,g);
  const l=loc(f,'detail',0);card(p).fragments[0]={...l,anchors:card(p).anchors};card(p).scopeTitle!.fragment=l;denied(p,g);
  const g2=structuredClone(g0);g2.fiches.find(x=>x.id==='recolter')!.detail[0]={t:'p',x:'Sans terme de tête.'};const p2=sample(g2);denied(p2,g2);
 });
 it('PV forward or reverse prevents generic title even if isolated block unrelated',()=>{
  const g=structuredClone(g0);g.pointsAVerifier=[{id:'pv-1',titre:'Fictif',texte:'Point non résolu',fiches:['recolter'],sources:['livret']}];const p=sample(g);denied(p,g);
  g.fiches.find(x=>x.id==='recolter')!.pv=['pv-1'];denied(sample(g),g);
  const bad=sample();card(bad).pvIsolation={parentSha:hash('e'),projectionTitle:'Récolter',titleFragment:card(bad).scopeTitle!.fragment,exclusions:[{pointId:'pv-1',pointSha:hash('f'),fragment:card(bad).scopeTitle!.fragment,disposition:'unavailable-value-not-claimed',affected:[],justification:'Fiction non autorisée à exposer.',boundary:'Fiction non autorisée à exposer.',anchors:card(bad).anchors,pointAnchors:[{sourceId:'livret',section:'PV fictif',pages:[2]}]}],statementSha:hash('e')};expect(bind(bad)).toBeNull();
 });
 it('incoming explicit labels cannot leak parent or projected title; normative links keep existing semantics',()=>{
  for(const label of ['Parent non projeté','Récolter']){const g=structuredClone(g0);g.fiches.find(x=>x.id==='but-du-jeu')!.essentiel=[{t:'p',x:'Voir [[recolter|'+label+']].'}];const p=sample(g),a=bind(p)!;expect(qualificationGuideValid(a,g)).toBe(false);expect(qualifiedFragments(a,'but-du-jeu',{mode:'standard'},g)).toBeNull();card(p).review={status:'pending'};const pending=bind(p)!;expect(qualificationGuideValid(pending,g)).toBe(false);}
  const p=sample();p.cards[0].links[0].kind='normative';const a=bind(p)!;expect(qualificationGuideValid(a,g0)).toBe(true);expect(qualificationGate(a,'but-du-jeu',{}).state).toBe('inconnu');expect(qualificationGate(a,'but-du-jeu',{mode:'standard'}).state).toBe('compatible');expect(qualifiedFragments(a,'but-du-jeu',{mode:'standard'},g0)).not.toBeNull();
 });
 it('untrusted pack/guide/source changes and fake review absent refused; legacy unchanged',()=>{
  const p=sample(),old=authority(p);for(const mutate of [(p:QualificationPack)=>delete card(p).scopeTitle,(p:QualificationPack)=>{card(p).scopeTitle!.title='Parent non projeté';},(p:QualificationPack)=>{card(p).review={status:'pending'};}]){const x=structuredClone(p);mutate(x);expect(authorizeQualificationPack(x,old)).toBeNull();}
  expect(bind(p,{guideSha:hash('f')})).toBeNull();expect(bind(p,{sources:[{id:'livret',sha256:hash('f')}]})).toBeNull();expect(bind(p,{edition:'other'})).toBeNull();
  const missing=sample();(card(missing).review as {devSha?:string}).devSha=undefined;expect(bind(missing)).toBeNull();const bad=sample();card(bad).review={status:'legacy-h24'};expect(bind(bad)).toBeNull();
  p.format='legacy-h24';expect(qualificationPackSchema.safeParse(p).success).toBe(false);
  const pin={...CONSULTATION_REGISTRY.eclipse,guideId:'demo',guideSha:canonicalGuideSha(g0),sourceId:'livret',sourceTitle:'Livret de règles fictif',pages:6,tranche:{bases:['fin-de-partie']}} as unknown as ConsultationPin;const legacy=legacyQualificationPack(pin,g0)!;expect(legacy.cards.some(c=>c.scopeTitle)).toBe(false);expect(qualifiedFragments(legacy,'recolter',{},g0)).toBeNull();
 });
});
