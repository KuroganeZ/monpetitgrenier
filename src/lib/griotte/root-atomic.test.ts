import {describe,it,expect} from "vitest";
import {evaluateRootAtomic as run} from "./root-atomic";
import {initial,result,transition,replay,pickVersion,startSchema} from "./arbiter-engine";
import {rootAtomicRules} from "./root-atomic-rules";

const base={confirmed:true,externalEffect:false};
const p={...base,intent:"outcast",cultPresent:true,ownTurn:true,step:true,pile:"lostSouls",complete:true,previous:"rabbit",fox:4,rabbit:2,mouse:1};
const a={...base,intent:"sacrifice",cultPresent:true,ownTurn:true,daylight:true,card:"a",suit:"bird",zone:"hand",firstUse:true,reserve:3};
const v={...base,intent:"vengeance",cultPresent:true,observed:true,unresolved:true,battle:true,role:"defender",owner:"cult",kind:"warrior",piece:"w"};
const minister=(id:string,rank:string)=>({id,rank,swayed:true,crown:true});
const piece=(id:string,kind:string,owner="duchy")=>({id,kind,owner,removed:true});
const d={...base,intent:"price",duchyPresent:true,unresolved:true,simultaneous:true,complete:true,pieces:[piece("b","market")],ministersComplete:true,ministers:[minister("m1","lord"),minister("m2","noble")],cultPresent:false,handCount:3};
describe("R46 closed Root observations",()=>{
 it("all 3-color count vectors, prior colors, and bird count invariance",()=>{
  for(const previous of ["fox","rabbit","mouse"] as const)for(let fox=0;fox<=5;fox++)for(let rabbit=0;rabbit<=5;rabbit++)for(let mouse=0;mouse<=5;mouse++){
   const expectation=[["fox",fox],["rabbit",rabbit],["mouse",mouse]] as const;
   const sole=expectation.filter(([,score])=>expectation.every(([k,other])=>k===undefined||score>=other));
   const color=sole.length===1?sole[0][0]:previous;
   const face=sole.length!==1||color===previous?"hated":"normal";
   for(const bird of [0,5,undefined])expect(run({...p,previous,fox,rabbit,mouse,bird})).toMatchObject({code:"classified",applied:false,value:{color,face,clearSouls:false}});
  }
 });
 it.each([
 [{...p,fox:-1},"invalid"],[{...p,rabbit:2.5},"invalid"],[{...p,bird:2,total:6},"conflict"],
 [{...p,complete:false,fox:null},"needs_fact"],[{...p,previous:null},"needs_fact"],[{...p,pile:"commonDiscard"},"not_ready"],
 [{...p,ownTurn:false},"not_ready"],[{...p,cultPresent:false},"not_applicable"],[{...p,externalEffect:true},"unsupported_variant"],
 [{...a,zone:"revealed",firstUse:false},"ineligible"],[{...a,zone:"revealed",firstUse:true},"conflict"],[{...a,firstUse:false},"conflict"],
 [{...a,prior:["a"]},"conflict"],[{...a,prior:["b","b"]},"conflict"],[{...a,suit:"rabbit"},"ineligible"],[{...a,reserve:0},"partial_effect_not_qualified"],[{...a,reserve:null},"needs_fact"],
 [{...v,owner:"other"},"not_applicable"],[{...v,role:"attacker"},"not_applicable"],[{...v,battle:false,role:null},"not_applicable"],[{...v,unresolved:false},"idempotent_already_resolved"],
 [{...d,unresolved:false},"idempotent_already_resolved"],[{...d,pieces:[piece("b","tunnel")],ministersComplete:false,ministers:null},"not_applicable"],
 [{...d,pieces:[piece("b","market"),piece("b","market")]},"conflict"],[{...d,ministers:[minister("m1","lord"),minister("m1","noble")]},"conflict"],
 [{...d,ministers:[]},"partial_effect_not_qualified"],[{...d,ministersComplete:false},"needs_fact"],[{...d,complete:false},"not_ready"],[{...d,simultaneous:false},"not_ready"],
 [{...d,ministers:[{...minister("m1","lord"),crown:false}]},"conflict"],
 [{...p,confirmed:false},"not_ready"],[{...p,unexpected:"x"},"invalid"]
 ] as const)("refuses incompatible case %j", (input,code)=>{expect(run(input)).toMatchObject({code,applied:false});});
 it("Vengeance, Sacrifice, and max-rank target set",()=>{
  expect(run(v)).toMatchObject({code:"obligatory_destination",value:{destination:"acolytes",amount:1}});
  expect(run(a)).toMatchObject({code:"eligible",value:{amount:1},applied:false});
  expect(run({...d,pieces:[piece("b","market"),piece("c","citadel")],ministers:[minister("m1","lord"),minister("m2","lord"),minister("m3","noble")]})).toMatchObject({code:"target_set",value:{ids:["m1","m2"],triggerCount:1}});
  expect(run({...d,pieces:[piece("c","citadel")],ministers:[minister("m2","noble")]})).toMatchObject({code:"target_set",value:{ids:["m2"],triggerCount:1}});
 });
 it("batch Vengeance is one observation with no duplicate or inconsistent piece",()=>{
  expect(run({...v,quantity:3,batchComplete:true,pieceIds:["w1","w2","w3"]})).toMatchObject({code:"obligatory_destination",value:{amount:3}});
  expect(run({...v,quantity:3,batchComplete:false}).code).toBe("needs_fact");
  expect(run({...v,quantity:2,batchComplete:true,pieceIds:["w1","w1"]}).code).toBe("conflict");
  expect(run({...v,quantity:2,batchComplete:true,pieceIds:["w1"]}).code).toBe("conflict");
  expect(run({...v,battle:false,role:"defender"}).code).toBe("conflict");
  expect(run({...v,quantity:0,batchComplete:true}).code).toBe("invalid");
  expect(run({...a,reserve:26}).code).toBe("invalid");
  expect(run({...d,ministers:[1,2,3,4].map(i=>minister("m"+i,"lord"))}).code).toBe("conflict");
 });
 it("routing and retake don't invent game effects",()=>{
  const r={...base,intent:"route",cultPresent:true,step:"spent",card:"domination",observed:true};
  expect(run(r)).toMatchObject({value:{destination:"lostSouls"},applied:false});
  expect(run({...r,step:"clear"})).toMatchObject({value:{destination:"availableDomination"}});
  expect(run({...r,step:"clear",card:"ordinary"})).toMatchObject({value:{destination:"commonDiscard"}});
  const t={...base,intent:"retake",cultPresent:true,ownTurn:true,step:true,card:"a",zone:"revealed",revealedThisTurn:true};
  expect(run(t)).toMatchObject({value:{destination:"hand"}});
  expect(run({...t,zone:"lostSouls"})).toMatchObject({code:"not_applicable"});
 });
});
describe("R46 existing receipts/lifecycle",()=>{
 const samples=[
  ["no","outcast","yes","yes","lostSouls","rabbit","yes",4,2,1],
  ["no","sacrifice","yes","yes","yes","hand","bird","yes",3],
  ["no","yes","yes","yes","yes",2,"yes",2,"lord","noble","yes",3],
 ] as const;
 for(const [index,rule] of rootAtomicRules.entries())it(rule.version+" confirm, rewind, close, replay",()=>{
  const facts=samples[index], events=facts.map((value,step)=>({revision:step+1,payload:{type:"answer",step,value}}));
  let state=replay(rule,events.length,events)!;
  expect(state).not.toBeNull();expect(result(rule,state).status).toBe("not-ready");expect(rule.next(state.facts)).toBeNull();
  const confirm={revision:events.length+1,payload:{type:"confirm"}};
  state=replay(rule,confirm.revision,[...events,confirm])!;
  expect(result(rule,state).status).toBe("verdict");
  expect(result(rule,{...state,active:state.active.slice(1)}).status).toBe("clarify");
  const rewound=transition(rule,state,{type:"rewind",step:3},confirm.revision+1)!;
  expect(rewound.facts).toHaveLength(3);expect(result(rule,rewound).status).toBe("not-ready");expect(transition(rule,rewound,{type:"resolve"},confirm.revision+2)).toBeNull();
  const closed=transition(rule,state,{type:"resolve"},confirm.revision+1)!;
  expect(result(rule,closed).status).toBe("closed");expect(transition(rule,closed,{type:"resolve"},confirm.revision+2)).toBeNull();
  expect(pickVersion(rule.version)).toBe(rule);expect(initial().facts).toEqual([]);
 });
 it("rejects foreign rule version and retains legacy request schema",()=>{
  const start={id:"123e4567-e89b-42d3-a456-426614174000",gameId:"x",edition:"root-vf-2023"};
  expect(startSchema.safeParse(start).success).toBe(true);
  expect(startSchema.safeParse({...start,ruleVersion:"root-price-r46"}).success).toBe(true);
  expect(startSchema.safeParse({...start,ruleVersion:"foreign"}).success).toBe(false);
 });
});
