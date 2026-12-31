import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {db} from "@/lib/db";
import {registerLiveParty,abandonLiveParty,getLiveParty,finishBoundParty,listLiveParties} from "@/server/griotte-party";
import {startArbiter,commandArbiter,readArbiter,pilotGames} from "@/server/griotte-arbiter";
import {createPlayWithScores,findOrCreatePlayer} from "@/server/players";
import type {CaseView} from "@/lib/griotte/arbiter-engine";
import type {BindingInput} from "@/lib/griotte/live-identity";
let checks=0;
function check(v:unknown,label:string){assert.ok(v,label);checks++;console.log("PASS",label);}
function verify(v:CaseView){
  if(v.result.status!=="verdict"||!v.proof||!v.binding)return false;
  const p=v.proof,body={caseId:v.id,gameId:v.gameId,revision:v.revision,ruleVersion:p.ruleVersion,guideRevision:p.guideRevision,observations:p.observations,confirmedAt:p.confirmedAt,decision:v.result,binding:v.binding};
  return createHash("sha256").update(JSON.stringify(body)).digest("hex")===p.seal;
}
async function main(){
  const url=process.env.DATABASE_URL;
  if(!url||url!==process.env.E2E_DATABASE_URL||process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||process.env.MPG_GRIOTTE_PILOT!=="1"||new URL(url).hostname!=="127.0.0.1")throw Error("Dedicated loopback test DB only");
  const owner=await db.user.findUniqueOrThrow({where:{email:"e2e@example.com"}});
  const other=await db.user.create({data:{email:`h15-${randomUUID()}@invalid.test`,name:"Other test owner",passwordHash:"never-used"}});
  const games=await pilotGames(),eclipse=games.find(x=>x.rule==="eclipse")!,root=games.find(x=>x.rule==="root")!,eternal=games.find(x=>x.rule==="eternal")!;
  const before=await db.play.count();
  const id=randomUUID(),startedAt=new Date().toISOString(),roster=["H15 Alice","H15 Bob"];
  const raw={id,gameId:eclipse.id,startedAt,roster};
  check(!(await registerLiveParty(owner.id,{...raw,roster:["Alice","alice"]})).ok,"Duplicate normalized participant rejected");
  const registrations=await Promise.all([registerLiveParty(owner.id,raw),registerLiveParty(owner.id,raw)]);
  check(registrations.every(r=>r.ok)&&await db.griotteParty.count({where:{id}})===1,"Concurrent same draft id registers once");
  check(!(await registerLiveParty(owner.id,{...raw,id:randomUUID()})).ok,"Different draft cannot silently replace active party");
  check(!(await registerLiveParty(owner.id,{...raw,roster:[...roster].reverse()})).ok,"Roster order immutable");
  check(!await getLiveParty(other.id,id),"Other authenticated user cannot read party");
  check((await listLiveParties(other.id)).length===0,"Other authenticated user cannot list party");
  check(await db.play.count()===before,"Registering real live draft does not create historical Play");
  const binding:BindingInput={partyId:id,turn:1,actorSeat:1,ordinal:1,dieOrdinal:1};
  const start=(caseId:string,b:BindingInput,gameId=eclipse.id,edition="second-dawn-vf",actor=owner.id)=>startArbiter(actor,{id:caseId,gameId,edition,binding:b});
  const command=(caseId:string,revision:number,event:unknown,actor=owner.id)=>commandArbiter(actor,{id:caseId,revision,event});
  check(!(await start(randomUUID(),binding,eclipse.id,"second-dawn-vf",other.id)).ok,"Foreign party cannot start arbitration");
  check(!(await start(randomUUID(),{...binding,actorSeat:3})).ok,"Actor must belong to actual roster");
  check(!(await start(randomUUID(),binding,root.id,"root-vf-2023")).ok,"Party game and rule cannot be switched");
  const starts=await Promise.all([start(randomUUID(),binding),start(randomUUID(),binding)]);
  check(starts.every(x=>x.ok)&&starts[0].ok&&starts[1].ok&&starts[0].view.id===starts[1].view.id&&starts[0].view.binding?.eventId===starts[1].view.binding?.eventId,"Concurrent same physical coordinate returns one case");
  const first=starts[0];assert.ok(first.ok);const caseId=first.view.id,eventId=first.view.binding!.eventId;
  check((await db.griottePhysicalEvent.count({where:{partyId:id}}))===1,"Exactly one event registered");
  check(!(await command(caseId,0,{type:"answer",step:0,value:"yes"},other.id)).ok,"Foreign owner cannot mutate event");
  let rev=0;
  async function fill(c:string,from:number,offset:number,values:(string|number)[]){
    let v=from;let step=offset;
    for(const value of values){const r=await command(c,v++,{type:"answer",step:step++,value});assert.ok(r.ok,r.ok?"":r.error);}
    const r=await command(c,v,{type:"confirm"});assert.ok(r.ok);return r.view;
  }
  const hit=await fill(caseId,0,0,["yes",4,3,1]);rev=hit.revision;check(verify(hit)&&hit.result.status==="verdict"&&hit.result.code==="hit","Proof binds actual party/event/actor and confirmed facts");
  const rewind=await command(caseId,rev++,{type:"rewind",step:1});check(rewind.ok&&!rewind.view.proof&&rewind.view.binding?.eventId===eventId,"Correction revokes proof but preserves physical identity");
  const miss=await fill(caseId,rev,1,[3,3,1]);rev=miss.revision;check(verify(miss)&&miss.result.status==="verdict"&&miss.result.code==="miss"&&miss.binding?.eventId===eventId,"Corrected die reuses physical event, changes verdict");
  check((await start(randomUUID(),binding)).ok&&await db.griottePhysicalEvent.count({where:{partyId:id}})===1,"Start from another browser reuses case");
  // Fail after case CAS + event append, before physical event is resolved.
  await db.$executeRawUnsafe('CREATE OR REPLACE FUNCTION h15_fail_resolution() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."resolvedAt" IS NOT NULL THEN RAISE EXCEPTION \'H15 test fault\'; END IF; RETURN NEW; END; $$');
  await db.$executeRawUnsafe('CREATE TRIGGER h15_fail_resolution BEFORE UPDATE ON "GriottePhysicalEvent" FOR EACH ROW EXECUTE FUNCTION h15_fail_resolution()');
  try{
    check(!(await command(caseId,rev,{type:"resolve"})).ok,"Injected physical closure failure");
    const still=await readArbiter(owner.id,caseId);check(still.ok&&still.view.revision===rev&&still.view.proof?.seal===miss.proof?.seal,"Closure failure rolls back journal and physical marker");
    check((await db.griottePhysicalEvent.findUniqueOrThrow({where:{id:eventId}})).resolvedAt===null,"No physical closure survives failure");
  }finally{await db.$executeRawUnsafe('DROP TRIGGER h15_fail_resolution ON "GriottePhysicalEvent"');await db.$executeRawUnsafe('DROP FUNCTION h15_fail_resolution()');}
  const races=await Promise.all([command(caseId,rev,{type:"resolve"}),command(caseId,rev,{type:"resolve"})]);
  check(races.filter(x=>x.ok).length===1,"Concurrent closure exactly one winner");
  const again=await start(randomUUID(),binding);check(again.ok&&again.view.id===caseId&&again.view.result.status==="closed"&&!again.view.proof,"Already closed physical die cannot generate second verdict");
  check(!(await command(caseId,rev+1,{type:"rewind",step:0})).ok,"Resolved physical die cannot be corrected into a new draw");
  const second=await start(randomUUID(),{...binding,dieOrdinal:2});check(second.ok&&second.view.id!==caseId,"Distinct physical die in same window allowed");
  assert.ok(second.ok);const waiting=await fill(second.view.id,0,0,["yes",6]);
  check(waiting.proof!==undefined,"Second die has independent proof");
  const rootId=randomUUID();const r=await registerLiveParty(owner.id,{id:rootId,gameId:root.id,startedAt,roster:["H15 A","H15 B","H15 C","H15 D"]});check(r.ok,"Separate real Root game allowed concurrently");
  const rootBind={partyId:rootId,turn:1,actorSeat:3,ordinal:1,dieOrdinal:0};
  const rootCase=await start(randomUUID(),rootBind,root.id,"root-vf-2023");assert.ok(rootCase.ok);
  check(rootCase.view.binding?.orientedRoster[0]==="H15 C","Root seat mapping rotates to actual proposer");
  check(!(await command(rootCase.view.id,0,{type:"answer",step:0,value:3})).ok,"Root count cannot contradict bound roster");
  const eParty=randomUUID();
  check((await registerLiveParty(owner.id,{id:eParty,gameId:eternal.id,startedAt,roster:["H15 A","H15 B"]})).ok,"Separate real Eternal game");
  const eBind={partyId:eParty,turn:2,actorSeat:2,ordinal:1,dieOrdinal:0};
  const e1=await start(randomUUID(),eBind,eternal.id,"eternal-vf-livret1");assert.ok(e1.ok);
  const eView=await fill(e1.view.id,0,0,["yes","yes","yes",0,"yes","mono-red","mono-red","mono-red","no","yes","yes","no"]);
  check(verify(eView)&&eView.result.status==="verdict"&&eView.result.code==="award-no-overflow","Eternal proof bound to declared turn action");
  check((await command(e1.view.id,eView.revision,{type:"resolve"})).ok,"Close Eternal consultation only once");
  const e2=await start(randomUUID(),eBind,eternal.id,"eternal-vf-livret1");check(e2.ok&&e2.view.id===e1.view.id&&e2.view.result.status==="closed","Same jewel action cannot receive another active verdict");
  check(await db.play.count()===before,"All consultations leave journal unchanged");
  // Ordinary final save+closure on real isolated Play with explicit failure/rollback.
  const input={id,ownerId:owner.id,gameId:eclipse.id,startedAt:new Date(startedAt),roster,payload:{duration:42,score:[1,0]}};
  const save=async(tx:Parameters<Parameters<typeof finishBoundParty>[1]>[0])=>{
    const a=await findOrCreatePlayer(roster[0],tx),b=await findOrCreatePlayer(roster[1],tx);
    return createPlayWithScores({gameId:eclipse.id,playedAt:new Date(startedAt),context:"MAISON",direction:"HIGHEST",lines:[{playerId:a.id,score:1},{playerId:b.id,score:0}]},tx);
  };
  let fail=false;try{await finishBoundParty(input,async tx=>{await save(tx);throw Error("H15 save fault");});}catch{fail=true;}
  check(fail&&await db.play.count()===before&&!!await getLiveParty(owner.id,id),"Failure after real Play write rolls back both journal and live closure");
  const finished=await Promise.all([finishBoundParty(input,save),finishBoundParty(input,save)]);
  check(finished[0].id===finished[1].id&&await db.play.count()===before+1,"Concurrent final saves create exactly one historical Play");
  const saved=await db.griotteParty.findUniqueOrThrow({where:{id}});check(saved.playId===finished[0].id&&saved.closeReason==="saved"&&!!saved.closedAt,"Actual Play linked and live authority closed atomically");
  check(!(await readArbiter(owner.id,second.view.id)).ok&&!(await command(second.view.id,waiting.revision,{type:"resolve"})).ok,"Party closure invalidates even confirmed open case");
  let mismatch=false;try{await finishBoundParty({...input,payload:{duration:43}},save);}catch{mismatch=true;}
  check(mismatch&&await db.play.count()===before+1,"Changed retry cannot duplicate finished journal");
  check(!(await registerLiveParty(owner.id,raw)).ok,"Closed draft cannot reopen");
  check((await abandonLiveParty(owner.id,rootId)).ok&&!(await readArbiter(owner.id,rootCase.view.id)).ok,"Abandon authority without creating historical Play");
  check((await abandonLiveParty(owner.id,eParty)).ok,"Eternal party abandoned, no award mutation");
  const newId=randomUUID(),newTime=new Date().toISOString();
  check((await registerLiveParty(owner.id,{...raw,id:newId,startedAt:newTime})).ok,"New real party may start after previous closed");
  const raceCase=await start(randomUUID(),{...binding,partyId:newId});assert.ok(raceCase.ok);
  const observed=await fill(raceCase.view.id,0,0,["yes",6]);
  check(!(await start(raceCase.view.id,{...binding,partyId:newId,dieOrdinal:2})).ok,"Case ID cannot be rebound to a different physical event");
  await abandonLiveParty(other.id,newId);
  check(!!await getLiveParty(owner.id,newId),"Other owner cannot abandon this authority");
  const raceInput={...input,id:newId,startedAt:new Date(newTime),payload:{duration:7,score:[1,0]}};
  const raceSave=async(tx:Parameters<Parameters<typeof finishBoundParty>[1]>[0])=>{
    const a=await findOrCreatePlayer(roster[0],tx),b=await findOrCreatePlayer(roster[1],tx);
    return createPlayWithScores({gameId:eclipse.id,playedAt:new Date(newTime),context:"MAISON",direction:"HIGHEST",lines:[{playerId:a.id,score:1},{playerId:b.id,score:0}]},tx);
  };
  const [closedRace,finishedRace]=await Promise.all([command(observed.id,observed.revision,{type:"resolve"}),finishBoundParty(raceInput,raceSave)]);
  const raceRow=await db.griotteParty.findUniqueOrThrow({where:{id:newId}}),raceEvent=await db.griottePhysicalEvent.findUniqueOrThrow({where:{id:observed.binding!.eventId}});
  check(raceRow.playId===finishedRace.id&&raceRow.closedAt!==null&&await db.play.count()===before+2,"Racing event closure and real party save keep one Play");
  check(closedRace.ok?raceEvent.resolvedAt!==null&&raceEvent.resolvedAt.getTime()<=raceRow.closedAt!.getTime():raceEvent.resolvedAt===null,"Event resolved before party closes, or not at all");
  check(!(await readArbiter(owner.id,observed.id)).ok,"After racing finish no active verdict");
  const remain=await listLiveParties(owner.id);for(const p of remain)await abandonLiveParty(owner.id,p.id);
  console.log(`${checks} PostgreSQL H15 checks passed`);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
