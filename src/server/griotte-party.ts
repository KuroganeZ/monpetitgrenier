import "server-only";
import {createHash} from "node:crypto";
import {Prisma} from "@prisma/client";
import {db} from "@/lib/db";
import {RULES} from "@/lib/griotte/arbiter-engine";
import {isRootAtomic} from "@/lib/griotte/root-atomic-rules";
import {partySchema,rosterSchema,sameRoster,type LivePartyView} from "@/lib/griotte/live-identity";
import {parseStoredGuide} from "@/server/rules-guide";
import {z} from "zod";

export const serializable={isolationLevel:Prisma.TransactionIsolationLevel.Serializable} as const;
type PartyResult={ok:true;partyId:string}|{ok:false;error:string};
const denied=():PartyResult=>({ok:false,error:"Partie d’arbitrage indisponible."});
const conflict=():PartyResult=>({ok:false,error:"Une autre partie est déjà liée à ce jeu, ou la situation a changé. Reprends-la dans Griotte."});
export function retryable(error:unknown):boolean{
  return error instanceof Prisma.PrismaClientKnownRequestError&&["P2034","P2002"].includes(error.code);
}
export async function activeParty(tx:Prisma.TransactionClient,ownerId:string,id:string){
  const row=await tx.griotteParty.findFirst({where:{id,ownerId,closedAt:null,linked:true}});
  if(!row||!await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
  const roster=rosterSchema.safeParse(row.roster);
  if(!roster.success)return null;
  const game=await tx.game.findFirst({where:{id:row.gameId,partedAt:null,parentGameId:null},select:{id:true,name:true,bggId:true,minPlayers:true,maxPlayers:true,rulesGuide:{select:{content:true,updatedAt:true}}}});
  const rule=game&&RULES.find(r=>r.bggId===game.bggId);
  if(!game||!rule||!game.rulesGuide||!parseStoredGuide(game.id,game.rulesGuide))return null;
  return {row,roster:roster.data,game,rule};
}
export async function registerLiveParty(ownerId:string,raw:unknown):Promise<PartyResult>{
  const p=partySchema.safeParse(raw);if(process.env.MPG_GRIOTTE_PILOT!=="1"||!p.success)return denied();
  for(let n=0;n<3;n++)try{
    return await db.$transaction(async tx=>{
      if(!await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return denied();
      const prior=await tx.griotteParty.findUnique({where:{id:p.data.id}});
      if(prior){
        const roster=rosterSchema.safeParse(prior.roster);
        return prior.ownerId===ownerId&&prior.gameId===p.data.gameId&&!prior.closedAt&&prior.startedAt.toISOString()===new Date(p.data.startedAt).toISOString()&&roster.success&&sameRoster(roster.data,p.data.roster)&&await activeParty(tx,ownerId,prior.id)?{ok:true,partyId:prior.id}:denied();
      }
      const game=await tx.game.findFirst({where:{id:p.data.gameId,partedAt:null,parentGameId:null},select:{bggId:true,minPlayers:true,maxPlayers:true,rulesGuide:{select:{content:true,updatedAt:true}}}});
      const rule=game&&RULES.find(r=>r.bggId===game.bggId);
      if(!game||!rule||!game.rulesGuide||!parseStoredGuide(p.data.gameId,game.rulesGuide))return denied();
      if(rule.key!=="root"&&(p.data.roster.length<game.minPlayers||p.data.roster.length>game.maxPlayers))return denied();
      if(rule.key==="root"&&(p.data.roster.length<2||p.data.roster.length>6))return denied();
      if(await tx.griotteParty.findFirst({where:{ownerId,gameId:p.data.gameId,closedAt:null,linked:true},select:{id:true}}))return conflict();
      const row=await tx.griotteParty.create({data:{id:p.data.id,ownerId,gameId:p.data.gameId,startedAt:new Date(p.data.startedAt),roster:p.data.roster}});
      return {ok:true,partyId:row.id};
    },serializable);
  }catch(e){if(!retryable(e)||n===2)return conflict();}
  return conflict();
}
export async function getLiveParty(ownerId:string,id:string):Promise<LivePartyView|null>{
  if(process.env.MPG_GRIOTTE_PILOT!=="1"||!z.uuid().safeParse(id).success)return null;
  try{return await db.$transaction(async tx=>{
    const p=await activeParty(tx,ownerId,id);if(!p)return null;
    const es=await tx.griottePhysicalEvent.findMany({where:{partyId:id},orderBy:[{turn:"asc"},{actorSeat:"asc"},{ordinal:"asc"},{dieOrdinal:"asc"}],include:{case:{select:{id:true}}}});
    return {id,gameId:p.game.id,gameName:p.game.name,rule:p.rule.key,startedAt:p.row.startedAt.toISOString(),roster:p.roster,events:es.flatMap(e=>e.case?[{caseId:e.case.id,...(isRootAtomic(e.kind)?{ruleVersion:e.kind}:{}),turn:e.turn,actorSeat:e.actorSeat,ordinal:e.ordinal,dieOrdinal:e.dieOrdinal,resolved:e.resolvedAt!==null}]:[])};
  },serializable);}catch{return null;}
}
export async function listLiveParties(ownerId:string):Promise<LivePartyView[]>{
  if(process.env.MPG_GRIOTTE_PILOT!=="1")return [];
  const rows=await db.griotteParty.findMany({where:{ownerId,closedAt:null,linked:true},select:{id:true},take:24});
  return (await Promise.all(rows.map(r=>getLiveParty(ownerId,r.id)))).filter((p):p is LivePartyView=>p!==null);
}
export async function abandonLiveParty(ownerId:string,id:unknown):Promise<PartyResult>{
  const p=z.uuid().safeParse(id);if(!p.success)return denied();
  // Closing a previously registered pilot draft remains possible with flag off.
  try{return await db.$transaction(async tx=>{
    if(!await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return denied();
    const row=await tx.griotteParty.findFirst({where:{id:p.data,ownerId}});
    if(!row)return {ok:true,partyId:p.data}; // local draft never registered (or foreign); no mutation
    if(row.closedAt)return {ok:true,partyId:row.id}; // a stale local copy may be discarded, never reopen or alter saved party
    const update=await tx.griotteParty.updateMany({where:{id:row.id,ownerId,closedAt:null},data:{closedAt:new Date(),closeReason:"abandoned"}});
    return update.count===1?{ok:true,partyId:row.id}:denied();
  },serializable);}catch{return conflict();}
}

// Journal save is invoked by its normal explicit action. The case registry adds
// an idempotency boundary, not a second save or an automatic game effect.
export class LiveDraftAlreadyClosed extends Error {
  constructor(public readonly reason:"saved"|"abandoned"){super(reason==="saved"?"Partie déjà enregistrée":"Partie abandonnée");}
}
export type FinishBinding={id:string;ownerId:string;gameId:string;startedAt:Date;roster:string[];payload:unknown};
export async function finishBoundParty(input:FinishBinding,save:(tx:Prisma.TransactionClient)=>Promise<{id:string}>):Promise<{id:string}>{
  return finishLiveDraft(input,save,true);
}

// Ordinary live and linked live finishes share the same unique draft row.
// An unlinked draft is recorded and closed in this same transaction. No open
// arbitration authority is exposed before Griotte explicitly registers it.
export async function finishLiveDraft(input:FinishBinding,save:(tx:Prisma.TransactionClient)=>Promise<{id:string}>,requireRegistered=false):Promise<{id:string}>{
  const valid=partySchema.safeParse({id:input.id,gameId:input.gameId,startedAt:input.startedAt.toISOString(),roster:input.roster});
  if(!valid.success)throw Error("Partie liée invalide");
  const finishHash=createHash("sha256").update(JSON.stringify({gameId:input.gameId,startedAt:input.startedAt.toISOString(),roster:input.roster,payload:input.payload})).digest("hex");
  for(let n=0;n<3;n++)try{
    return await db.$transaction(async tx=>{
      if(!await tx.user.findUnique({where:{id:input.ownerId},select:{id:true}}))throw Error("Propriétaire absent");
      let row=await tx.griotteParty.findUnique({where:{id:input.id}});
      if(!row&&!requireRegistered){
        // This INSERT and registerLiveParty compete on the same primary key.
        // On contention, Serializable retries observe the winning identity.
        row=await tx.griotteParty.create({data:{id:input.id,ownerId:input.ownerId,gameId:input.gameId,startedAt:input.startedAt,roster:input.roster,linked:false}});
      }
      if(row&&(row.ownerId!==input.ownerId||row.gameId!==input.gameId))throw Error("Partie liée inconnue");
      const roster=row&&rosterSchema.safeParse(row.roster);
      if(!row||!roster?.success||!sameRoster(roster.data,input.roster)||row.startedAt.getTime()!==input.startedAt.getTime())throw Error("Partie liée inconnue ou joueurs modifiés");
      if(row.closedAt){
        if(row.closeReason==="saved"&&row.playId&&row.finishHash===finishHash&&await tx.play.findUnique({where:{id:row.playId},select:{id:true}}))return {id:row.playId};
        throw new LiveDraftAlreadyClosed(row.closeReason==="abandoned"?"abandoned":"saved");
      }
      // Lock the party before journal writes; a racing arbiter also writes or
      // reads this row under SERIALIZABLE, so neither sees a partial close.
      const lock=await tx.griotteParty.updateMany({where:{id:row.id,ownerId:input.ownerId,closedAt:null},data:{startedAt:row.startedAt}});
      if(lock.count!==1)throw Error("Partie liée modifiée");
      const play=await save(tx);
      const closed=await tx.griotteParty.updateMany({where:{id:row.id,ownerId:input.ownerId,closedAt:null},data:{closedAt:new Date(),closeReason:"saved",playId:play.id,finishHash}});
      if(closed.count!==1)throw Error("Partie liée modifiée");
      return play;
    },serializable);
  }catch(e){if(!retryable(e)||n===2)throw e;}
  throw Error("Enregistrement incertain");
}

export async function abandonLiveDraft(ownerId:string,raw:unknown):Promise<PartyResult>{
  const p=partySchema.safeParse(raw);if(!p.success)return denied();
  for(let n=0;n<3;n++)try{
    return await db.$transaction(async tx=>{
      if(!await tx.user.findUnique({where:{id:ownerId},select:{id:true}}))return denied();
      const prior=await tx.griotteParty.findUnique({where:{id:p.data.id}});
      if(prior){
        const roster=rosterSchema.safeParse(prior.roster);
        if(prior.ownerId!==ownerId||prior.gameId!==p.data.gameId||prior.startedAt.getTime()!==new Date(p.data.startedAt).getTime()||!roster.success||!sameRoster(roster.data,p.data.roster))return denied();
        if(prior.closedAt)return {ok:true,partyId:prior.id};
        const updated=await tx.griotteParty.updateMany({where:{id:prior.id,ownerId,closedAt:null},data:{closedAt:new Date(),closeReason:"abandoned"}});
        return updated.count===1?{ok:true,partyId:prior.id}:denied();
      }
      if(!await tx.game.findUnique({where:{id:p.data.gameId},select:{id:true}}))return denied();
      await tx.griotteParty.create({data:{id:p.data.id,ownerId,gameId:p.data.gameId,startedAt:new Date(p.data.startedAt),roster:p.data.roster,linked:false,closedAt:new Date(),closeReason:"abandoned"}});
      return {ok:true,partyId:p.data.id};
    },serializable);
  }catch(e){if(!retryable(e)||n===2)return conflict();}
  return conflict();
}
