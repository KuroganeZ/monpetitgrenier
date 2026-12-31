import { describe,it,expect } from "vitest";
import { initial,replay,result,transition,pickRule,commandSchema,startSchema,type Event } from "./arbiter-engine";
import { verdict as legacyVerdict } from "./eclipse-arbiter";
import type { Fact,Rule } from "./arbiter-contract";
const eclipse=pickRule("eclipse")!;
const root=()=>pickRule("root")!;
const eternal=()=>pickRule("eternal")!;
const answer=(step:number,value:Fact):Event=>({type:"answer",step,value});
function stream(facts:Fact[],confirm=true){
  const events:Event[]=facts.map((value,step)=>answer(step,value));
  if(confirm)events.push({type:"confirm"});
  return events.map((payload,i)=>({revision:i+1,payload}));
}
function run(rule:Rule,facts:Fact[]){
  const events=stream(facts);
  const state=replay(rule,events.length,events);
  expect(state).not.toBeNull();return state!;
}
describe("H14 shared journal",()=>{
  it("E1 native adapter matches previous verdict in all 484 numeric + 2 automatic combinations",()=>{
    for(let d=2;d<=5;d++)for(let a=0;a<=10;a++)for(let s=0;s<=10;s++){
      const facts:Fact[]=["yes",d,a,s];expect(result(eclipse,run(eclipse,facts))).toEqual(legacyVerdict({facts,phase:"confirmed"}));
    }
    for(const d of [1,6]){
      const facts:Fact[]=["yes",d];expect(result(eclipse,run(eclipse,facts))).toEqual(legacyVerdict({facts,phase:"confirmed"}));
    }
  });
  it("active receipt identities removed on rewind, retained prefix exact, confirmation invalidated",()=>{
    const s=run(eclipse,["yes",4,3,1]);
    expect(s.active.map(r=>r.revision)).toEqual([1,2,3,4]);expect(s.confirmedAt).toBe(5);
    const re=transition(eclipse,s,{type:"rewind",step:1},6)!;
    expect(re).toEqual({facts:["yes"],active:[{revision:1,step:0,value:"yes"}],phase:"draft",confirmedAt:null});
    expect(result(eclipse,re).status).toBe("not-ready");
    expect(transition(eclipse,re,{type:"confirm"},7)).toBeNull();
    const corrected=[answer(1,3),answer(2,3),answer(3,1),{type:"confirm"}].reduce((x,e,i)=>transition(eclipse,x,e,i+7)!,re);
    expect(corrected.active.map(r=>r.revision)).toEqual([1,7,8,9]);expect(corrected.confirmedAt).toBe(10);expect(result(eclipse,corrected)).toMatchObject({code:"miss"});
    const closed=transition(eclipse,corrected,{type:"resolve"},11)!;
    expect(closed.confirmedAt).toBeNull();expect(transition(eclipse,closed,{type:"rewind",step:0},12)).toBeNull();
  });
  it("categorical proof fails closed for altered active observations or reference",()=>{
    const s=run(eclipse,["yes",4,3,1]);
    expect(result(eclipse,{...s,confirmedAt:null}).status).toBe("clarify");
    expect(result(eclipse,{...s,active:s.active.slice(1)}).status).toBe("clarify");
    expect(result(eclipse,{...s,active:s.active.map((r,i)=>i===1?{...r,value:5}:r)}).status).toBe("clarify");
    expect(result(eclipse,{...s,active:s.active.map((r,i)=>i===1?{...r,revision:1}:r)}).status).toBe("clarify");
    const wrongSource={...eclipse,evaluate:()=>({status:"verdict",code:"hit",message:"Hit",calculation:"4+3-1",source:{edition:"x",pages:"19",sections:"x",sha256:"not-a-hash"}} as const)};
    expect(result(wrongSource,s).status).toBe("clarify");
    expect(transition(wrongSource,s,{type:"resolve"},6)).toBeNull();
  });
  it("refuses client claimed proof or state, wrong edition, out-of-order and extra receipts",()=>{
    expect(commandSchema.safeParse({id:"00000000-0000-4000-8000-000000000001",revision:0,event:{type:"confirm"},proof:"forged"}).success).toBe(false);
    expect(startSchema.safeParse({id:"00000000-0000-4000-8000-000000000001",gameId:"x",edition:"fake"}).success).toBe(false);
    expect(replay(eclipse,2,[{revision:1,payload:answer(0,"yes")},{revision:1,payload:answer(1,4)}])).toBeNull();
    expect(replay(eclipse,2,[{revision:1,payload:answer(0,"yes")},{revision:2,payload:answer(2,4)}])).toBeNull();
    expect(transition(eclipse,initial(),answer(0,"mono-red"),1)).toBeNull();
    expect(transition(root(),initial(),answer(0,"mono-red"),1)).toBeNull();
    expect(transition(eternal(),initial(),answer(0,"mono-red"),1)).toBeNull();
  });
  it("each rule frozen to its own BGG ID, edition and version",()=>{
    const rules=[eclipse,root(),eternal()];
    expect(new Set(rules.map(r=>r.bggId)).size).toBe(3);expect(new Set(rules.map(r=>r.edition)).size).toBe(3);expect(new Set(rules.map(r=>r.version)).size).toBe(3);
  });
  it("actual confirmed unknown is abstention and never a closed resolution",()=>{
    for(const rule of [eclipse,root(),eternal()]){
      const e=transition(rule,initial(),answer(0,"unknown"),1)!;expect(e).not.toBeNull();
      // Some adapters ask further questions; cannot resolve either before or after incomplete clarification.
      expect(transition(rule,e,{type:"resolve"},2)).toBeNull();
    }
  });
});
