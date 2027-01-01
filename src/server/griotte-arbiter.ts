import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { parseStoredGuide } from "@/server/rules-guide";
import { RULES, pickVersion, pickEdition, caseIdSchema, commandSchema, startSchema, replay, transition, result, initial, type CaseView, type Projection, type RuleKey } from "@/lib/griotte/arbiter-engine";
import {isRootAtomic, ROOT_ATOMIC_VERSIONS} from "@/lib/griotte/root-atomic-rules";
import {isEclipseAtomic,ECLIPSE_ATOMIC_VERSIONS} from "@/lib/griotte/eclipse-r47-private-rules";
import {eclipseAtomicAuthority} from "./griotte-eclipse-atomic";
import {rootAtomicAuthority} from "./griotte-consultation";
import type { Rule } from "@/lib/griotte/arbiter-contract";
import { activeParty, retryable } from "./griotte-party";
import { eventCoordinate, orientedRoster, type BindingView, type BindingInput } from "@/lib/griotte/live-identity";

export function arbiterEnabled() { return process.env.MPG_GRIOTTE_PILOT === "1"; }
type Response = { ok: true; view: CaseView } | { ok: false; error: string };
const isAtomic=(version:string)=>isRootAtomic(version)||isEclipseAtomic(version);
const atomicAuthority=(ownerId:string,gameId:string,version:string)=>isRootAtomic(version)?rootAtomicAuthority(ownerId,gameId):isEclipseAtomic(version)?eclipseAtomicAuthority(ownerId,gameId):Promise.resolve(null);
const unavailable = (): Response => ({ok:false,error:"Arbitrage indisponible ou situation inconnue."});
const changed = (): Response => ({ok:false,error:"La situation a changé ; actualise avant de réessayer."});
export type PilotGame={id:string;name:string;rule:RuleKey;atomicVersions?:readonly string[]};
export async function pilotGames(ownerId?:string):Promise<PilotGame[]> {
  if (!arbiterEnabled()) return [];
  const games=await db.game.findMany({where:{bggId:{in:RULES.map(r=>r.bggId)},parentGameId:null,partedAt:null},select:{id:true,name:true,bggId:true,rulesGuide:{select:{updatedAt:true,content:true}}}});
  return (await Promise.all(RULES.map(async rule=>{
    const game=games.find(g=>g.bggId===rule.bggId);
    return game?.rulesGuide&&parseStoredGuide(game.id,game.rulesGuide)?[{id:game.id,name:game.name,rule:rule.key,...(rule.key==="root"&&ownerId&&await rootAtomicAuthority(ownerId,game.id)?{atomicVersions:ROOT_ATOMIC_VERSIONS}:rule.key==="eclipse"&&ownerId&&await eclipseAtomicAuthority(ownerId,game.id)?{atomicVersions:ECLIPSE_ATOMIC_VERSIONS}:{})}]:[];
  }))).flat();
}
async function ownerExists(tx:Prisma.TransactionClient,ownerId:string){
  return !!await tx.user.findUnique({where:{id:ownerId},select:{id:true}});
}
async function scope(tx:Prisma.TransactionClient,gameId:string,rule:Rule){
  const game=await tx.game.findFirst({where:{id:gameId,bggId:rule.bggId,parentGameId:null,partedAt:null},select:{rulesGuide:{select:{updatedAt:true,content:true}}}});
  if(!game?.rulesGuide||!parseStoredGuide(gameId,game.rulesGuide))return null;
  return game.rulesGuide;
}
function makeBinding(event:{id:string;partyId:string;turn:number;actorSeat:number;ordinal:number;dieOrdinal:number},roster:string[],startedAt:Date):BindingView{
  return {eventId:event.id,partyId:event.partyId,turn:event.turn,actorSeat:event.actorSeat,ordinal:event.ordinal,dieOrdinal:event.dieOrdinal,roster,actor:roster[event.actorSeat-1],orientedRoster:orientedRoster(roster,event.actorSeat),startedAt:startedAt.toISOString()};
}
function sameBinding(a:BindingView|undefined,b:BindingInput|undefined){
  if(!a||!b)return !a&&!b;
  return a.partyId===b.partyId&&a.turn===b.turn&&a.actorSeat===b.actorSeat&&a.ordinal===b.ordinal&&a.dieOrdinal===b.dieOrdinal;
}
async function read(tx:Prisma.TransactionClient,ownerId:string,id:string){
  if(!await ownerExists(tx,ownerId))return null;
  const row=await tx.griotteCase.findFirst({where:{id,ownerId},include:{events:{orderBy:{revision:"asc"}},physicalEvent:true}});
  const rule=row&&pickVersion(row.ruleVersion.split("@")[0]);
  if(!row||!rule)return null;
  const current=await scope(tx,row.gameId,rule);
  if(!current||current.updatedAt.getTime()!==row.guideRevision.getTime())return null;
  if(isEclipseAtomic(rule.version)&&(row.physicalEventId||row.physicalEvent))return null;
  const authority=await atomicAuthority(ownerId,row.gameId,rule.version);
  if(row.ruleVersion!==(isAtomic(rule.version)?authority&&rule.version+"@"+authority:rule.version))return null;
  const state=replay(rule,row.revision,row.events);
  if(!state)return null;
  let binding:BindingView|undefined;
  if(row.physicalEvent){
    const e=row.physicalEvent,p=await activeParty(tx,ownerId,e.partyId);
    if(!p||p.game.id!==row.gameId||p.rule.key!==rule.key||e.kind!==(isRootAtomic(rule.version)?rule.version:rule.key)||
       !eventCoordinate(rule.key,{partyId:e.partyId,turn:e.turn,actorSeat:e.actorSeat,ordinal:e.ordinal,dieOrdinal:e.dieOrdinal},p.roster))return null;
    if((state.phase==="resolved")!==(e.resolvedAt!==null)||(e.resolvedAt!==null&&e.resolutionRevision!==row.revision))return null;
    if(rule.key==="root"&&!isRootAtomic(rule.version)&&state.facts.length>0&&state.facts[0]!=="unknown"&&state.facts[0]!==p.roster.length)return null;
    binding=makeBinding(e,p.roster,p.row.startedAt);
  }else if(row.physicalEventId)return null;
  return {row,state,rule,binding};
}
type ScopeRow={id:string;gameId:string;guideRevision:Date;revision:number;ruleVersion:string};
function view(row:ScopeRow,rule:Rule,state:Projection,binding?:BindingView):CaseView{
  const decision=result(rule,state);
  const base:CaseView={id:row.id,gameId:row.gameId,rule:rule.key,...(isAtomic(rule.version)?{ruleVersion:rule.version}:{}),revision:row.revision,state:{facts:state.facts,phase:state.phase},result:decision,...(binding?{binding}:{})};
  if(decision.status!=="verdict"||state.confirmedAt===null)return base;
  const body={caseId:row.id,gameId:row.gameId,revision:row.revision,ruleVersion:row.ruleVersion,guideRevision:row.guideRevision.toISOString(),observations:state.active,confirmedAt:state.confirmedAt,decision,...(binding?{binding}:{})};
  const seal=createHash("sha256").update(JSON.stringify(body)).digest("hex");
  return {...base,proof:{seal,revision:body.revision,ruleVersion:body.ruleVersion,observations:body.observations,confirmedAt:body.confirmedAt,guideRevision:body.guideRevision,...(binding?{binding}:{})}};
}
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable} as const;
export async function startArbiter(ownerId:string,raw:unknown):Promise<Response>{
  const p=startSchema.safeParse(raw);
  if(!arbiterEnabled()||!p.success)return unavailable();
  const rule=p.data.ruleVersion?pickVersion(p.data.ruleVersion):pickEdition(p.data.edition);
  if(!rule||rule.edition!==p.data.edition||(isEclipseAtomic(rule.version)&&p.data.binding))return unavailable();
  // A serializable predicate read can conflict even for distinct case IDs.
  // Safe retry: same request ID, edition and owner, never a new write identity.
  for(let attempt=0;attempt<3;attempt++)try{
    return await db.$transaction(async tx=>{
      if(!await ownerExists(tx,ownerId))return unavailable();
      const existing=await read(tx,ownerId,p.data.id);
      if(existing)return existing.row.gameId===p.data.gameId&&existing.rule.version===rule.version&&sameBinding(existing.binding,p.data.binding)?{ok:true,view:view(existing.row,existing.rule,existing.state,existing.binding)}:unavailable();
      const current=await scope(tx,p.data.gameId,rule);
      if(!current)return unavailable();
      const authority=await atomicAuthority(ownerId,p.data.gameId,rule.version);
      if(isAtomic(rule.version)&&!authority)return unavailable();
      const storedVersion=authority?rule.version+"@"+authority:rule.version;
      let binding:BindingView|undefined;
      if(p.data.binding){
        const party=await activeParty(tx,ownerId,p.data.binding.partyId);
        if(!party||party.game.id!==p.data.gameId||party.rule.key!==rule.key)return unavailable();
        const coord=eventCoordinate(rule.key,p.data.binding,party.roster);
        if(!coord)return unavailable();
        const key={...coord,kind:isRootAtomic(rule.version)?rule.version:coord.kind};
        const lock=await tx.griotteParty.updateMany({where:{id:party.row.id,ownerId,closedAt:null},data:{startedAt:party.row.startedAt}});
        if(lock.count!==1)return changed();
        const prior=await tx.griottePhysicalEvent.findUnique({where:{partyId_kind_turn_actorSeat_ordinal_dieOrdinal:key},include:{case:{select:{id:true}}}});
        if(prior){
          if(!prior.case)return unavailable();
          const c=await read(tx,ownerId,prior.case.id);
          return c&&sameBinding(c.binding,p.data.binding)?{ok:true,view:view(c.row,c.rule,c.state,c.binding)}:unavailable();
        }
        // A second snapshot of the same Root decision family cannot be
        // opened until the preceding identified consultation is closed.
        // This is a consultation receipt, not proof that pieces were moved.
        if(isRootAtomic(rule.version)&&await tx.griottePhysicalEvent.findFirst({where:{partyId:party.row.id,kind:rule.version,resolvedAt:null},select:{id:true}}))return {ok:false,error:"Une autre vérification de cette famille est ouverte. Reprends-la et clôture-la avant le prochain événement."};
        const e=await tx.griottePhysicalEvent.create({data:{id:randomUUID(),...key}});
        binding=makeBinding(e,party.roster,party.row.startedAt);
      }
      const row=await tx.griotteCase.create({data:{id:p.data.id,ownerId,gameId:p.data.gameId,guideRevision:current.updatedAt,ruleVersion:storedVersion,physicalEventId:binding?.eventId}});
      return {ok:true,view:view(row,rule,initial(),binding)};
    },serial);
  }catch(error){
    if(!retryable(error)||attempt===2)return changed();
  }
  return changed();
}
export async function readArbiter(ownerId:string,id:unknown):Promise<Response>{
  const p=caseIdSchema.safeParse(id);
  if(!arbiterEnabled()||!p.success)return unavailable();
  try{return await db.$transaction(async tx=>{
    const c=await read(tx,ownerId,p.data);
    return c?{ok:true,view:view(c.row,c.rule,c.state,c.binding)}:unavailable();
  },serial);}catch{return changed();}
}
export async function commandArbiter(ownerId:string,raw:unknown):Promise<Response>{
  const p=commandSchema.safeParse(raw);
  if(!arbiterEnabled()||!p.success||p.data.revision>=150)return unavailable();
  try{return await db.$transaction(async tx=>{
    const c=await read(tx,ownerId,p.data.id);
    if(!c)return unavailable();
    if(c.row.revision!==p.data.revision)return changed();
    if(c.binding){
      if(c.rule.key==="root"&&!isRootAtomic(c.rule.version)&&p.data.event.type==="answer"&&p.data.event.step===0&&p.data.event.value!=="unknown"&&p.data.event.value!==c.binding.roster.length)return unavailable();
      // Common row lock with closure of the live party, including retries.
      const partyLock=await tx.griotteParty.updateMany({where:{id:c.binding.partyId,ownerId,closedAt:null},data:{startedAt:new Date(c.binding.startedAt)}});
      if(partyLock.count!==1)return changed();
    }
    const revision=c.row.revision+1;
    const next=transition(c.rule,c.state,p.data.event,revision);
    if(!next)return unavailable();
    const updated=await tx.griotteCase.updateMany({where:{id:c.row.id,ownerId,revision:c.row.revision},data:{revision}});
    if(updated.count!==1)return changed();
    await tx.griotteCaseEvent.create({data:{caseId:c.row.id,revision,payload:p.data.event}});
    if(c.binding&&p.data.event.type==="resolve"){
      const resolved=await tx.griottePhysicalEvent.updateMany({where:{id:c.binding.eventId,partyId:c.binding.partyId,resolvedAt:null},data:{resolvedAt:new Date(),resolutionRevision:revision}});
      if(resolved.count!==1)throw Error("Événement déjà résolu");
    }
    return {ok:true,view:view({...c.row,revision},c.rule,next,c.binding)};
  },serial);}catch{return changed();}
}
