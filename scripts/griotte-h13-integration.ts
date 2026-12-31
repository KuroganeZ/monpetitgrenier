// Exécution uniquement sur PostgreSQL jetable, hors CI générale.
// DATABASE_URL must match the dedicated E2E_DATABASE_URL and opt-in.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { startArbiter, readArbiter, commandArbiter } from "@/server/griotte-arbiter";
let checks=0;
function check(value:unknown, label:string){assert.ok(value,label);checks++;console.log("PASS",label);}
async function main(){
  const url=process.env.DATABASE_URL;
  if(!url || url!==process.env.E2E_DATABASE_URL || process.env.MPG_GRIOTTE_PILOT!=="1" || process.env.MPG_GRIOTTE_H13_DB_TEST!=="1" || new URL(url).hostname!=="127.0.0.1") throw Error("Dedicated loopback DB required");
  const owner=await db.user.findUniqueOrThrow({where:{email:"e2e@example.com"}});
  const other=await db.user.create({data:{email:`h13-${randomUUID()}@invalid.test`,name:"Other test owner",passwordHash:"never-used"}});
  const game=await db.game.findUniqueOrThrow({where:{bggId:246900}});
  const unrelated=await db.game.findUniqueOrThrow({where:{slug:"e2e-catan"}});
  const before=await db.play.count();
  const id=randomUUID();
  const start={id,gameId:game.id,edition:"second-dawn-vf"};
  const cmd=(revision:number,event:unknown,actor=owner.id)=>commandArbiter(actor,{id,revision,event});
  check(!(await startArbiter(owner.id,{...start,gameId:unrelated.id})).ok,"Other game rejected");
  check(!(await startArbiter("missing-owner",start)).ok,"Unknown owner rejected");
  const created=await startArbiter(owner.id,start);check(created.ok,"Owner starts on compatible game");
  check((await startArbiter(owner.id,start)).ok,"Retry starts same case");
  check(!(await readArbiter(other.id,id)).ok,"Other authenticated owner cannot read");
  check(!(await startArbiter(other.id,start)).ok,"Other authenticated owner cannot take existing ID");
  check(!(await cmd(0,{type:"answer",step:0,value:"yes"},other.id)).ok,"Other authenticated owner cannot mutate");
  check(!(await cmd(0,{type:"answer",step:1,value:4})).ok,"Out-of-order fact rejected");
  const race=await Promise.all([cmd(0,{type:"answer",step:0,value:"yes"}),cmd(0,{type:"answer",step:0,value:"no"})]);
  check(race.filter(x=>x.ok).length===1,"Concurrent version CAS one winner");
  const current=await readArbiter(owner.id,id);assert.ok(current.ok);
  check(current.view.revision===1,"Durable revision after concurrent calls");
  if(current.view.state.facts[0]==="no"){assert.ok((await cmd(1,{type:"rewind",step:0})).ok);assert.ok((await cmd(2,{type:"answer",step:0,value:"yes"})).ok);}
  const c=await readArbiter(owner.id,id);assert.ok(c.ok);let rev=c.view.revision;
  check(!(await cmd(rev-1,{type:"answer",step:1,value:4})).ok,"Stale command rejected");
  // A real transaction error after CAS but before journal insert. Test-only trigger.
  await db.$executeRawUnsafe('CREATE OR REPLACE FUNCTION h13_fail_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION \'H13 test fault\'; END; $$');
  await db.$executeRawUnsafe('CREATE TRIGGER h13_fail_event BEFORE INSERT ON "GriotteCaseEvent" FOR EACH ROW EXECUTE FUNCTION h13_fail_event()');
  try{
    check(!(await cmd(rev,{type:"answer",step:1,value:4})).ok,"Injected database write fails");
    const still=await readArbiter(owner.id,id);check(still.ok&&still.view.revision===rev&&still.view.state.facts.length===1,"CAS and journal rollback together");
  }finally{await db.$executeRawUnsafe('DROP TRIGGER h13_fail_event ON "GriotteCaseEvent"');await db.$executeRawUnsafe('DROP FUNCTION h13_fail_event()');}
  for(const [step,value] of [[1,4],[2,3],[3,1]] as const)check((await cmd(rev++,{type:"answer",step,value})).ok,`Observe step ${step}`);
  const result=await cmd(rev++,{type:"confirm"});check(result.ok&&result.view.result.status==="verdict"&&result.view.result.code==="hit","Verified 4 + 3 - 1 verdict");
  check((await cmd(rev++,{type:"rewind",step:1})).ok,"Rewind");
  const after=await readArbiter(owner.id,id);check(after.ok&&after.view.state.facts.length===1&&after.view.result.status==="not-ready","Reopen removes downstream answers and verdict");
  for(const [step,value] of [[1,3],[2,3],[3,1]] as const)assert.ok((await cmd(rev++,{type:"answer",step,value})).ok);
  const corrected=await cmd(rev++,{type:"confirm"});check(corrected.ok&&corrected.view.result.status==="verdict"&&corrected.view.result.code==="miss","Correction yields miss");
  check((await cmd(rev++,{type:"resolve"})).ok,"Explicit closure");
  check(!(await cmd(rev,{type:"rewind",step:0})).ok,"Resolved case cannot reopen");
  check(!(await cmd(rev,{type:"resolve"})).ok,"Resolved case cannot resolve twice");
  check(await db.play.count()===before,"No Play mutation");
  const newer=randomUUID();check((await startArbiter(owner.id,{...start,id:newer})).ok,"New independent case");
  await db.rulesGuide.update({where:{gameId:game.id},data:{updatedAt:new Date(Date.now()+2000)}});
  check(!(await readArbiter(owner.id,newer)).ok,"Changed guide invalidates scope");
  process.env.MPG_GRIOTTE_PILOT="0";
  check(!(await readArbiter(owner.id,id)).ok,"Feature disabled rejects reads");
  check(!(await startArbiter(owner.id,{...start,id:randomUUID()})).ok,"Feature disabled rejects starts");
  check(!(await cmd(rev,{type:"resolve"})).ok,"Feature disabled rejects writes");
  console.log(`${checks} PostgreSQL integration checks passed`);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
