import assert from "node:assert/strict";
import { randomUUID,createHash } from "node:crypto";
import { db } from "@/lib/db";
import { startArbiter,commandArbiter,readArbiter,pilotGames } from "@/server/griotte-arbiter";
import type { CaseView } from "@/lib/griotte/arbiter-engine";
import type { Fact } from "@/lib/griotte/arbiter-contract";
let checks=0;
function check(value:unknown,label:string){assert.ok(value,label);checks++;console.log("PASS",label);}
function verify(view:CaseView){
  if(view.result.status!=="verdict"||!view.proof)return false;
  const p=view.proof;
  const body={caseId:view.id,gameId:view.gameId,revision:view.revision,ruleVersion:p.ruleVersion,guideRevision:p.guideRevision,observations:p.observations,confirmedAt:p.confirmedAt,decision:view.result};
  return createHash("sha256").update(JSON.stringify(body)).digest("hex")===p.seal;
}
async function main(){
  const url=process.env.DATABASE_URL;
  if(!url||url!==process.env.E2E_DATABASE_URL||process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||process.env.MPG_GRIOTTE_PILOT!=="1"||new URL(url).hostname!=="127.0.0.1")throw Error("Dedicated loopback test DB only");
  const owner=await db.user.findUniqueOrThrow({where:{email:"e2e@example.com"}});
  const games=await pilotGames();check(games.length===3&&new Set(games.map(g=>g.rule)).size===3,"Three compatible applications mapped to distinct rules");
  const root=games.find(g=>g.rule==="root")!,eternal=games.find(g=>g.rule==="eternal")!;
  const before=await db.play.count();
  const rId=randomUUID(),eId=randomUUID();
  const start=(id:string,gameId:string,edition:string)=>startArbiter(owner.id,{id,gameId,edition});
  const command=(id:string,revision:number,event:unknown)=>commandArbiter(owner.id,{id,revision,event});
  check(!(await start(randomUUID(),root.id,"eternal-vf-livret1")).ok,"Cross-game edition refused");
  check(!(await start(randomUUID(),eternal.id,"root-vf-2023")).ok,"Reverse cross-game edition refused");
  const starts=await Promise.all([start(rId,root.id,"root-vf-2023"),start(eId,eternal.id,"eternal-vf-livret1")]);
  check(starts.every(x=>x.ok),"Independent cases start concurrently");
  const duplicated=randomUUID();
  const dup=await Promise.all([start(duplicated,root.id,"root-vf-2023"),start(duplicated,root.id,"root-vf-2023")]);
  check(dup.every(x=>x.ok&&x.view.id===duplicated)&&await db.griotteCase.count({where:{id:duplicated}})===1,"Concurrent identical start is idempotent");
  check(!(await start(rId,root.id,"eternal-vf-livret1")).ok,"Same ID cannot switch rule");
  async function fill(id:string,revision:number,step:number,facts:Fact[]){
    let rev=revision;let index=step;
    for(const value of facts){const r=await command(id,rev++,{type:"answer",step:index++,value});assert.ok(r.ok,r.ok?"":r.error);}
    const r=await command(id,rev,{type:"confirm"});assert.ok(r.ok);return r.view;
  }
  const rFacts:Fact[]=[4,"yes","yes",2,"no","available",1,"available",2,"available",3];
  const eFacts:Fact[]=["yes","yes","yes",0,"yes","bi-red-blue","red","mono-red","mono-red","no","yes","yes","no"];
  const rv=await fill(rId,0,0,rFacts);
  check(rv.rule==="root"&&rv.result.status==="verdict"&&rv.result.code==="eligible"&&verify(rv),"Root qualified with bound receipt proof");
  const ev=await fill(eId,0,0,eFacts);
  check(ev.rule==="eternal"&&ev.result.status==="verdict"&&ev.result.code==="award-no-overflow"&&verify(ev),"Eternal qualified with bound receipt proof");
  check(rv.proof!.seal!==ev.proof!.seal,"Proof separated by domain and case");
  const rr=await readArbiter(owner.id,rId);check(rr.ok&&rr.view.proof?.seal===rv.proof?.seal,"Deterministic proof after database read");
  const old=rv.proof!.observations;
  const rewind=await command(rId,rv.revision,{type:"rewind",step:6});
  check(rewind.ok&&rewind.view.state.facts.length===6&&!rewind.view.proof,"Root rewind withdraws proof and suffix");
  const corrected=await fill(rId,rv.revision+1,6,[3,"available",2,"available",3]);
  check(corrected.result.status==="verdict"&&corrected.result.code==="lower-witness"&&verify(corrected),"Root corrected score changes verdict");
  check(corrected.proof!.observations.slice(0,6).every((x,i)=>x.revision===old[i].revision)&&corrected.proof!.observations.slice(6).every(x=>x.revision>rv.revision),"Proof keeps only prefix and new receipt identifiers");
  check(corrected.proof?.seal!==rv.proof?.seal,"Root corrected proof new seal");
  check(!(await command(rId,rv.revision,{type:"resolve"})).ok,"Stale Root decision cannot close new case");
  const closure=await command(eId,ev.revision,{type:"resolve"});
  check(closure.ok&&closure.view.result.status==="closed"&&!closure.view.proof,"Eternal closure removes active proof");
  check(!(await command(eId,ev.revision+1,{type:"rewind",step:0})).ok,"Eternal closure cannot reopen");
  const races=await Promise.all([command(rId,corrected.revision,{type:"rewind",step:0}),command(rId,corrected.revision,{type:"resolve"})]);
  check(races.filter(x=>x.ok).length===1,"Concurrent Root closure and correction exactly one winner");
  const now=await readArbiter(owner.id,rId);check(now.ok&&!now.view.proof,"After race old categorical proof unavailable");
  check(await db.play.count()===before,"No game history mutation");
  const unknown=await start(randomUUID(),eternal.id,"eternal-vf-livret1");check(unknown.ok,"Fresh Eternal case");
  if(!unknown.ok)throw Error(unknown.error);
  const u=await fill(unknown.view.id,0,0,["unknown"]);
  check(u.result.status==="clarify"&&!u.proof,"Unknown Eternal context abstains without proof");
  check(!(await command(u.id,u.revision,{type:"resolve"})).ok,"No closure of unverified result");
  // Invalidate only Eternal's guide; existing Root/Eclipse records must not change.
  await db.rulesGuide.update({where:{gameId:eternal.id},data:{updatedAt:new Date(Date.now()+3000)}});
  check(!(await readArbiter(owner.id,u.id)).ok,"Changed guide rev invalidates Eternal only");
  const still=await readArbiter(owner.id,rId);check(still.ok,"Independent Root scope remains readable");
  console.log(`${checks} PostgreSQL H14 checks passed`);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
