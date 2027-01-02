/** R55B: navigation only. Candidates MUST come from a frozen, approved and
 * context-compatible projection. No vocabulary from games, rules, or recipes. */
export const CATALOGUE_QUERY_MAX=400;
export const LEGACY_EXACT_QUERY_MAX=100;
const STOP=new Set(("a à au aux avec ce ces cet cette ceci cela ça ca chacun comme comment dans de dès des du donc elle elles en encore entre est sont être etre été et étant etant eux il ils je j la le les leur leurs lui ma mais me mes moi mon ne n nos notre nous on ou où par pas pour puis que quel quelle quelles quels qui quoi sa sans se ses si son sur ta te tes toi ton tu un une vos votre vous y d l qu c s m t peux peut peuvent pourrais pourrait pourriez puis-je dois doit devrais devrait faudrait faut savoir sais sait savais voudrait voudrais voudriez veux veut veux-tu serais serait serais-je sera serait-il aimerais aimerait souhaiterais souhaite souhaites explique expliquer expliquez comprends comprendre compris question réponse reponse dire dis dites plaît plait merci bonjour salut stp svp désolé desole désolée desolee simplement juste bien vraiment exactement précisément precisement autrement alors aussi lorsque lorsqu quand the an of to in on from at for and or with how what which can do does is are am i my me we our you your this that those these it they them please").split(/\s+/));
const normalize=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
function terms(s:string):string[]{
 // Inline references are not evidence of the target being viewable. Never use
 // a linked id or label as a token in the approximate route.
 const clean=s.replace(/\[\[[^\]]*\]\]/g," ");
 const original=clean.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
 // Stopwords are checked before accent folding: "des" is an article,
 // whereas an accented homograph may carry meaning. No synonym dictionary.
 return [...new Set(original.filter(w=>w.length>=2&&w.length<=64&&!STOP.has(w)&&!/^\d+$/.test(w)).map(normalize))];
}
// Conservative inflection equivalence for multi-token navigation only.
// Never guess a stem for single-token queries or transform verbal conjugations.
function pluralKey(w:string):string{
 if(w.length>=5&&w.endsWith("s"))return w.slice(0,-1);
 if(w.length>=5&&w.endsWith("eaux"))return w.slice(0,-1);
 return w;
}
export type QualifiedNavigationCandidate={id:string;title:string;fragments:readonly string[]};
export function rankQualifiedNavigation(query:string,candidates:readonly QualifiedNavigationCandidate[]):string[]{
 if(typeof query!=="string"||query.trim().length<2||query.length>CATALOGUE_QUERY_MAX||!Array.isArray(candidates)||candidates.length>500)return [];
 const raw=terms(query);if(raw.length===0||raw.length>72)return [];
 const key=raw.length>1?pluralKey:(w:string)=>w;
 const qs=[...new Set(raw.map(key))];
 if(qs.length===1&&raw.length>1)return []; // repeated singular/plural is only one clue
 const ids=new Set<string>(),rows:{id:string;title:Set<string>;body:Set<string>;blocks:Set<string>[]}[]=[];
 let total=0;
 for(const c of candidates){
  if(!c||typeof c.id!=="string"||!/^([a-z0-9][a-z0-9-]{0,99})$/.test(c.id)||ids.has(c.id)||typeof c.title!=="string"||!Array.isArray(c.fragments)||c.fragments.length>500||c.fragments.some((x:unknown)=>typeof x!=="string"))return [];
  total+=c.title.length+c.fragments.reduce((n:number,x:string)=>n+x.length,0);
  if(total>2_000_000)return [];
  ids.add(c.id);
  const title=new Set(terms(c.title).map(key)),blocks=c.fragments.map((x:string)=>new Set(terms(x).map(key)));
  rows.push({id:c.id,title,blocks,body:new Set(blocks.flatMap((b:Set<string>)=>[...b]))});
 }
 // Statistics are exclusively over already compatible candidates, never a
 // withheld title or body. Frequency is a caution against generic matches.
 const tf=new Map(qs.map(w=>[w,rows.reduce((n,r)=>n+Number(r.title.has(w)||r.body.has(w)),0)]));
 const threshold=qs.length===1?1:qs.length<=4?Math.max(2,Math.ceil(qs.length*.6)):Math.max(3,Math.ceil(qs.length*.35));
 const ranked:{id:string;score:number;titleFound:number;found:number}[]=[];
 for(const r of rows){
  const found=qs.filter(w=>r.title.has(w)||r.body.has(w));
  if(found.length<threshold)continue;
  const titleFound=found.filter(w=>r.title.has(w)).length;
  const coLocated=Math.max(0,...r.blocks.map(b=>found.filter(w=>b.has(w)).length));
  const distinct=found.some(w=>tf.get(w)!<=Math.max(1,Math.floor(rows.length/2)));
  // A single rare exact title word may navigate. Otherwise require several
  // distinct clues; body-only candidates need co-location, not a bag of
  // coincidentally shared words assembled across unrelated paragraphs.
  if(qs.length===1&&(!titleFound||tf.get(qs[0])!>Math.max(1,Math.floor(rows.length/3))))continue;
  if(qs.length>1&&!titleFound&&(found.length<3||coLocated<2))continue;
  if(qs.length>1&&!distinct&&titleFound<2)continue;
  const score=found.reduce((v,w)=>v+(r.title.has(w)?3:1.5)*(1+Math.log((1+rows.length)/(1+tf.get(w)!))),0)+titleFound+Math.min(coLocated,3)*.25;
  ranked.push({id:r.id,score,titleFound,found:found.length});
 }
 ranked.sort((a,b)=>b.score-a.score||(a.id<b.id?-1:a.id>b.id?1:0));
 if(!ranked.length)return [];
 // Refuse a broad near-tie instead of offering an arbitrary top result.
 // Two strong title matches may be displayed as equally plausible references,
 // with no implied choice, automatic article opening or rules verdict.
 const top=ranked[0],near=ranked.filter(x=>x.score>=top.score*.82);
 if(near.length>2||(near.length===2&&near.some(x=>x.titleFound<2)))return [];
 return ranked.filter(x=>x.score>=top.score*.60).slice(0,3).map(x=>x.id);
}
