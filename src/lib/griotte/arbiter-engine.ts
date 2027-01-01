import { z } from "zod";
import {bindingSchema,type BindingView} from "./live-identity";
import { eclipseRule } from "./eclipse-rule";
import { rootRule } from "./root-rule";
import { eternalRule } from "./eternal-rule";
import { validAnswer, type Fact, type Result, type Rule } from "./arbiter-contract";

import {rootAtomicRules, ROOT_ATOMIC_VERSIONS,isRootAtomic} from "./root-atomic-rules";
import {eclipseR47PrototypeRules, ECLIPSE_ATOMIC_VERSIONS} from "./eclipse-r47-private-rules";
export const RULES = [eclipseRule,rootRule,eternalRule] as const;
export const ALL_RULES = [...RULES,...rootAtomicRules,...eclipseR47PrototypeRules] as const;
export type RuleKey=Rule["key"];
export function pickRule(key:string):Rule|undefined{return RULES.find(r=>r.key===key);}
export function pickVersion(version:string):Rule|undefined{return ALL_RULES.find(r=>r.version===version);}
export function pickEdition(edition:string):Rule|undefined{return RULES.find(r=>r.edition===edition);}
const factSchema=z.union([z.string().min(1).max(64),z.number().int().min(0).max(1000)]);
const eventSchema=z.discriminatedUnion("type",[
  z.strictObject({type:z.literal("answer"),step:z.number().int().min(0).max(23),value:factSchema}),
  z.strictObject({type:z.literal("rewind"),step:z.number().int().min(0).max(23)}),
  z.strictObject({type:z.literal("confirm")}),
  z.strictObject({type:z.literal("resolve")}),
]);
export type Event=z.infer<typeof eventSchema>;
export const commandSchema=z.strictObject({id:z.uuid(),revision:z.number().int().min(0).max(150),event:eventSchema});
export const startSchema=z.strictObject({id:z.uuid(),gameId:z.string().min(1).max(100),edition:z.enum(["second-dawn-vf","root-vf-2023","eternal-vf-livret1"]),binding:bindingSchema.optional(),ruleVersion:z.enum([...ROOT_ATOMIC_VERSIONS,...ECLIPSE_ATOMIC_VERSIONS]).optional()});
export const caseIdSchema=z.uuid();
export type Receipt={revision:number;step:number;value:Fact};
export type Projection={facts:Fact[];active:Receipt[];phase:"draft"|"confirmed"|"resolved";confirmedAt:number|null};
export type CaseView={
 id:string;gameId:string;rule:RuleKey;ruleVersion?:string;revision:number;state:{facts:Fact[];phase:Projection["phase"]};
 result:Result;binding?:BindingView;proof?:{seal:string;revision:number;ruleVersion:string;observations:Receipt[];confirmedAt:number;guideRevision:string;binding?:BindingView};
};
export function initial():Projection{return {facts:[],active:[],phase:"draft",confirmedAt:null};}
export function ready(rule:Rule,state:Projection):boolean{return rule.next(state.facts)===null;}
export function result(rule:Rule,state:Projection):Result{
  if(state.phase==="resolved")return {status:"closed",message:rule.closedMessage};
  if(state.phase!=="confirmed"||!ready(rule,state))return {status:"not-ready",message:"Confirme les observations avant d’obtenir une réponse."};
  // A categorical result must be tied to the exact active, ordered receipts
  // and a later explicit confirmation. No source on invalid evidence.
  const confirmed=state.confirmedAt;
  if(confirmed===null||!Number.isSafeInteger(confirmed)||confirmed<1||confirmed>150||
     state.active.length!==state.facts.length||
     state.active.some((r,i)=>r.step!==i||r.value!==state.facts[i]||
       !Number.isSafeInteger(r.revision)||r.revision<1||r.revision>=confirmed||
       (i>0&&r.revision<=state.active[i-1].revision)))
    return {status:"clarify",message:"Les observations confirmées ne sont plus cohérentes. Reprends la situation."};
  const decision=rule.evaluate(state.facts);
  if(decision.status==="verdict"&&(!/^[a-f0-9]{64}$/.test(decision.source.sha256)||!decision.source.pages||!decision.source.edition||!decision.source.sections))
    return {status:"clarify",message:"La référence de cette réponse n’est pas établie."};
  return decision;
}
export function transition(rule:Rule,state:Projection,raw:unknown,revision:number):Projection|null {
  const parsed=eventSchema.safeParse(raw);
  if(!parsed.success||state.phase==="resolved"||!Number.isSafeInteger(revision)||revision<1||revision>150)return null;
  const e=parsed.data;
  if(e.type==="rewind")return e.step<state.facts.length?{facts:state.facts.slice(0,e.step),active:state.active.slice(0,e.step),phase:"draft",confirmedAt:null}:null;
  if(e.type==="answer"){
    if(state.phase!=="draft"||e.step!==state.facts.length||e.step>=24)return null;
    const q=rule.next(state.facts);
    if(!q||!validAnswer(q,e.value))return null;
    return {...state,facts:[...state.facts,e.value],active:[...state.active,{revision,step:e.step,value:e.value}]};
  }
  if(e.type==="confirm")return state.phase==="draft"&&ready(rule,state)?{...state,phase:"confirmed",confirmedAt:revision}:null;
  if(e.type==="resolve")return (result(rule,state).status==="verdict"||(isRootAtomic(rule.version)&&state.phase==="confirmed"))?{...state,phase:"resolved",confirmedAt:null}:null;
  return null;
}
export function replay(rule:Rule,revision:number,events:{revision:number;payload:unknown}[]):Projection|null{
  if(!Number.isSafeInteger(revision)||revision!==events.length||revision>150||revision<0)return null;
  let state=initial();
  for(let i=0;i<events.length;i++){
    if(events[i].revision!==i+1)return null;
    const next=transition(rule,state,events[i].payload,i+1);
    if(!next)return null;
    state=next;
  }
  return state;
}
