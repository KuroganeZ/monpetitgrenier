import { describe, expect, it } from "vitest";
import { validAnswer, type Fact } from "./arbiter-contract";
import { rootRule } from "./root-rule";

type Score = number | "unknown" | "unavailable";
const score = (n:Score):Fact[] => typeof n==="number"?["available",n]:[n];
const facts = (count:number,target:number,candidateScore:Score,others:Score[],coalition:Fact="no"):Fact[] =>
  [count,"yes","yes",target,coalition,...score(candidateScore),...others.flatMap(score)];
const evaluate=(f:Fact[])=>rootRule.evaluate(f);
function assertAdmitted(f:Fact[]) {
  for(let i=0;i<f.length;i++) {
    const q=rootRule.next(f.slice(0,i));
    expect(q,`step ${i}`).not.toBeNull();
    expect(validAnswer(q!,f[i]),`step ${i}: ${String(f[i])}`).toBe(true);
    expect(rootRule.evaluate(f.slice(0,i)).status).toBe("not-ready");
  }
  expect(rootRule.next(f)).toBeNull();
}
describe("Root H14 — coalition du Vagabond",()=>{
  it("uses the pinned §9.2.8 edition and non-mutating consultation labels",()=>{
    expect(rootRule).toMatchObject({key:"root",bggId:237182,edition:"root-vf-2023",version:"root-coalition-vf-h14"});
    expect(rootRule.closeLabel).toBe("Clôturer la vérification");
    expect(evaluate(facts(4,2,1,[2,3]))).toMatchObject({status:"verdict",code:"eligible",source:{pages:"8",sha256:"3f39e38b241b794c1e19b44506efeb1ed1ec43a3a28d8de01ee517dc1220ac50"}});
  });
  it.each([2,3])("rejects coalition in a %i-player game only after identifying the proposer and target",count=>{
    const f:Fact[]=[count,"yes","yes",2];
    assertAdmitted(f);
    expect(evaluate(f)).toMatchObject({status:"verdict",code:"too-few"});
    expect(evaluate([count,"yes","yes"])).toMatchObject({status:"not-ready"});
  });
  it.each([4,5,6])("admits a minimum-score target for %i players",count=>{
    const f=facts(count,count,0,Array(count-2).fill(1));
    assertAdmitted(f);
    expect(evaluate(f)).toMatchObject({status:"verdict",code:"eligible",message:expect.stringContaining("autres conditions")});
  });
  it("admits ties and excludes the proposer from the comparison",()=>{
    const f=facts(6,4,10,[12,10,15,12]);
    assertAdmitted(f);
    expect(evaluate(f)).toMatchObject({status:"verdict",code:"eligible",calculation:expect.stringContaining("à égalité")});
    const result=evaluate(f);
    expect(result.status==="verdict"&&result.calculation).not.toContain("Joueur 1 :");
  });
  it("rejects self-targeting and a target already in a coalition",()=>{
    assertAdmitted([4,"yes","yes",1]);
    expect(evaluate([4,"yes","yes",1])).toMatchObject({status:"verdict",code:"self"});
    assertAdmitted([4,"yes","yes",2,"yes"]);
    expect(evaluate([4,"yes","yes",2,"yes"])).toMatchObject({status:"verdict",code:"already-coalition"});
  });
  it.each([
    ["unknown"],
    [4,"no"],
    [4,"unknown"],
    [4,"yes","no"],
    [4,"yes","unknown"],
    [4,"yes","yes","unknown"],
    [4,"yes","yes","outside"],
  ] as Fact[][])("abstains from unidentified roster/role/target: %j",(...f:Fact[])=>{
    assertAdmitted(f);
    expect(evaluate(f)).toMatchObject({status:"clarify"});
    expect(evaluate(f)).not.toHaveProperty("source");
  });
  it("labels each unique competitor once, excluding the candidate and proposer",()=>{
    const f=facts(6,3,7,[9,8,7,10]);
    const titles=f.map((_,i)=>rootRule.next(f.slice(0,i))!.title);
    expect(titles).toEqual([
      "Nombre de joueurs","Liste complète des joueurs","Rôle du joueur 1","Partenaire envisagé","Coalition existante du joueur 3",
      "Score du joueur 3","Points du joueur 3","Score du joueur 2","Points du joueur 2","Score du joueur 4","Points du joueur 4",
      "Score du joueur 5","Points du joueur 5","Score du joueur 6","Points du joueur 6",
    ]);
  });
  it("denies from a strictly lower witness despite missing competitor or unknown target coalition",()=>{
    const f=facts(6,3,5,["unknown","unavailable",3,2],"unknown");
    assertAdmitted(f);
    expect(evaluate(f)).toMatchObject({status:"verdict",code:"lower-witness",calculation:"Joueur 6 : 2 PV < joueur 3 : 5 PV."});
  });
  it("uses a deterministic lowest witness and seat tiebreak",()=>{
    const f=facts(6,5,10,[2,1,1,4]);
    expect(evaluate(f)).toMatchObject({status:"verdict",code:"lower-witness",calculation:"Joueur 3 : 1 PV < joueur 5 : 10 PV."});
    expect(evaluate(f)).toEqual(evaluate([...f]));
  });
  it.each(["unknown","unavailable"] as const)("does not invent a target score from %s",v=>{
    const f:Fact[]=[4,"yes","yes",2,"no",v];
    assertAdmitted(f);
    expect(evaluate(f).status).toBe("clarify");
  });
  it("distinguishes known available but unknown value from unavailable score",()=>{
    const missing:Fact[]=[4,"yes","yes",2,"no","available","unknown"];
    const unavailable:Fact[]=[4,"yes","yes",2,"no","unavailable"];
    assertAdmitted(missing);assertAdmitted(unavailable);
    expect(evaluate(missing).message).toContain("points actuels");
    expect(evaluate(unavailable).message).toContain("indisponible");
  });
  it.each([
    facts(4,2,5,["unknown",8]),
    facts(4,2,5,["unavailable",8]),
    facts(4,2,5,[7,8],"unknown"),
  ])("never positively decides without complete competitor scores and target availability",(...f:Fact[])=>{
    assertAdmitted(f);
    expect(evaluate(f).status).toBe("clarify");
  });
  it.each([
    [0],[1],[7],[2.5],["4"],[NaN],[Infinity],[4,"yes","yes",5],
    [4,"yes","yes",2,"no","available",-1],
    [4,"yes","yes",2,"no","available",101],
    [4,"yes","yes",2,"no","available",1.3],
    [4,"yes","yes",2,"yes",0],
    [4,"unknown","yes"],
    [4,"yes","yes",2,"no","available",2,"unknown","available",1,"unknown"],
  ] as Fact[][])("rejects malformed or extra facts: %j",(...f:Fact[])=>{
    expect(rootRule.next(f)).toBeNull();
    expect(evaluate(f)).toMatchObject({status:"clarify",message:expect.stringContaining("ne correspondent pas")});
  });
  it("rejects non-array and wrong runtime value types defensively",()=>{
    for(const bad of [null,undefined,{},true,["yes"],[4,{}],[4,"yes","yes",2,"no","available",false]]){
      const f=bad as unknown as Fact[];
      expect(rootRule.next(f)).toBeNull();
      expect(evaluate(f).status).toBe("clarify");
    }
  });
  it("exhaustively verifies result against minima across counts and seats and small scores",()=>{
    // Candidate score 0–3; every vector of other scores 0–3, counts 4–6.
    // 6,336 deterministic verified configurations (not a held-out corpus).
    let cases=0;
    for(let n=4;n<=6;n++) for(let target=2;target<=n;target++) for(let t=0;t<=3;t++){
      const count=n-2;
      for(let bits=0;bits<4**count;bits++){
        const others=Array.from({length:count},(_,i)=>Math.floor(bits/4**i)%4);
        const r=evaluate(facts(n,target,t,others));
        expect(r).toMatchObject({status:"verdict",code:others.some(x=>x<t)?"lower-witness":"eligible"});
        cases++;
      }
    }
    expect(cases).toBe(6336);
  });
});
