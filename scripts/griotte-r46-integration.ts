import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {db} from "@/lib/db";
import {registerLiveParty,abandonLiveParty} from "@/server/griotte-party";
import {startArbiter,commandArbiter,readArbiter,pilotGames} from "@/server/griotte-arbiter";
import type {CaseView} from "@/lib/griotte/arbiter-engine";
import {readFile,writeFile} from "node:fs/promises";
const env=process.env;
if(env.MPG_R46_RECIPE!=="1"||!env.DATABASE_URL?.includes("r44-test-only@127.0.0.1:55496/")||env.DATABASE_URL!==env.E2E_DATABASE_URL||!env.MPG_GRIOTTE_CONSULTATION_MANIFEST)throw Error("Dedicated R46 recipe only");
let checks=0;function check(v:unknown,description:string){assert.ok(v,description);checks++;console.log("PASS",description);}
async function main(){
 const owner=await db.user.findUniqueOrThrow({where:{email:"r44-owner@example.test"}});
 const other=await db.user.findUniqueOrThrow({where:{email:"r44-other@example.test"}});
 const game=(await pilotGames(owner.id)).find(g=>g.rule==="root")!;
 const journal=await db.play.count();
 check(game.atomicVersions?.length===3,"Owner three intent versions available");
 check(!(await pilotGames(other.id)).find(g=>g.rule==="root")?.atomicVersions,"Foreign owner no atomic versions");
 const id=randomUUID(),roster=["A","B","C","D"],startedAt=new Date().toISOString();
 check((await registerLiveParty(owner.id,{id,gameId:game.id,startedAt,roster})).ok,"Bound synthetic Root party");
 const binding={partyId:id,turn:1,actorSeat:2,ordinal:1,dieOrdinal:0};
 const start=(version:string,ordinal=1,actor=owner.id,caseId=randomUUID(),edition="root-vf-2023")=>startArbiter(actor,{id:caseId,gameId:game.id,edition,ruleVersion:version,binding:{...binding,ordinal}});
 const cmd=(c:CaseView,event:unknown,actor=owner.id)=>commandArbiter(actor,{id:c.id,revision:c.revision,event});
 async function fill(c:CaseView,values:(string|number)[]){
  for(const value of values){const r=await cmd(c,{type:"answer",step:c.state.facts.length,value});assert.ok(r.ok,r.ok?"":r.error);c=r.view;}
  const r=await cmd(c,{type:"confirm"});assert.ok(r.ok,r.ok?"":r.error);return r.view;
 }
 function verify(v:CaseView){
  if(v.result.status!=="verdict"||!v.proof||!v.binding)return false;
  const p=v.proof,body={caseId:v.id,gameId:v.gameId,revision:v.revision,ruleVersion:p.ruleVersion,guideRevision:p.guideRevision,observations:p.observations,confirmedAt:p.confirmedAt,decision:v.result,binding:v.binding};
  return createHash("sha256").update(JSON.stringify(body)).digest("hex")===p.seal;
 }
 check(!(await start("root-price-r46",1,other.id)).ok,"Foreign owner cannot start");
 check(!(await start("root-price-r46",1,owner.id,randomUUID(),"second-dawn-vf")).ok,"Edition mismatch rejected");
 const prior=await start("root-price-r46");assert.ok(prior.ok);
 const same=await start("root-price-r46");check(same.ok&&same.view.id===prior.view.id,"Same physical coordinate reuses case");
 check(!(await start("root-price-r46",2)).ok,"Unclosed same family blocks later snapshot");
 const simultaneous=await start("root-acolytes-r46");check(simultaneous.ok&&simultaneous.view.id!==prior.view.id,"Different decision family on same event remains distinct");
 check(!(await cmd(prior.view,{type:"answer",step:0,value:"no"},other.id)).ok,"Foreign command rejected");
 const price=await fill(prior.view,["no","yes","yes","yes","yes",2,"yes",2,"lord","noble","yes",3]);
 check(verify(price)&&price.result.status==="verdict"&&price.result.code==="target_set","First highest rank verdict sealed against physical observation");
 const rewind=await cmd(price,{type:"rewind",step:8});assert.ok(rewind.ok);
 check(!rewind.view.proof&&rewind.view.state.facts.length===8,"Rewind revokes proof and drops suffix");
 check(!(await cmd(price,{type:"resolve"})).ok,"Old revision cannot resolve");
 const fixed=await fill(rewind.view,["noble","noble","yes",3]);check(verify(fixed)&&fixed.result.status==="verdict"&&/ministre-1, ministre-2/.test(fixed.result.message),"Corrected target set recalculated");
 const closed=await cmd(fixed,{type:"resolve"});check(closed.ok&&closed.view.result.status==="closed","Closed first snapshot");
 const closedRetry=await start("root-price-r46");check(closedRetry.ok&&closedRetry.view.result.status==="closed"&&!closedRetry.view.proof,"Same event has no second active verdict");
 const next=await start("root-price-r46",2);assert.ok(next.ok);const second=await fill(next.view,["no","yes","yes","yes","yes",1,"yes",1,"squire","no",2]);
 check(verify(second)&&second.result.status==="verdict"&&/Écuyer/.test(second.result.message),"Second removal requires distinct confirmed updated snapshot");
 const manifest=env.MPG_GRIOTTE_CONSULTATION_MANIFEST!,original=await readFile(manifest);
 try{
  const m=JSON.parse(original.toString());m.guides.find((g:{edition:string})=>g.edition==="root-vf-2023").qualification.packSha="0".repeat(64);await writeFile(manifest,JSON.stringify(m));
  check(!(await readArbiter(owner.id,next.view.id)).ok&&!(await cmd(second,{type:"resolve"})).ok,"Stale pack blocks read/resolve");
 }finally{await writeFile(manifest,original);}
 check((await readArbiter(owner.id,next.view.id)).ok,"Exact restored authority restores same consultation");
 const pdf=env.RULEBOOKS_DIR+"/r44-root.pdf",source=await readFile(pdf);
 try{const altered=Buffer.from(source);altered[0]^=1;await writeFile(pdf,altered);check(!(await readArbiter(owner.id,next.view.id)).ok&&!(await cmd(second,{type:"resolve"})).ok,"P10 changed PDF bytes block existing read and write");}
 finally{await writeFile(pdf,source);}

 const old=env.MPG_GRIOTTE_ROOT_ATOMIC_AUTHORITY;delete env.MPG_GRIOTTE_ROOT_ATOMIC_AUTHORITY;
 try{check(!(await readArbiter(owner.id,next.view.id)).ok,"Disabled feature blocks existing R46 case");check(!(await pilotGames(owner.id)).find(g=>g.rule==="root")?.atomicVersions,"Disabled feature menu absent");}
 finally{env.MPG_GRIOTTE_ROOT_ATOMIC_AUTHORITY=old;}
 check((await abandonLiveParty(owner.id,id)).ok&&!(await readArbiter(owner.id,next.view.id)).ok,"Party closure invalidates R46 authority");
 check(await db.play.count()===journal,"No journal mutation");
 console.log("R46 integration PASS",checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
