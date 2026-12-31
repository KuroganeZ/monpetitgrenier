import { describe, expect, it } from "vitest";
import { eternalRule as rule } from "./eternal-rule";
import { type Fact, validAnswer } from "./arbiter-contract";

const pre:Fact[]=["yes","yes","yes",0,"yes"];
const post:Fact[]=["no","yes","yes","no"];
const mono:Fact[]=["mono-red","mono-red","mono-red"];
const happy:Fact[]=[...pre,"bi-red-blue","red","mono-red","mono-red",...post];

function checked(facts:readonly Fact[]) {
  for(let i=0;i<facts.length;i++) {
    const q=rule.next(facts.slice(0,i));
    if(!q||!validAnswer(q,facts[i])) throw new Error(`Invalid test observation ${i}: ${facts[i]}`);
  }
  expect(rule.next(facts)).toBeNull();
  return rule.evaluate(facts);
}
function denied(code:string,facts:readonly Fact[]) {
  const result=checked(facts);
  expect(result).toMatchObject({status:"verdict",code});
  return result;
}
function abstains(facts:readonly Fact[]) {
  const result=checked(facts);
  expect(result.status).toBe("clarify");
  expect(result).not.toHaveProperty("source");
}
const unknownAt=(facts:readonly Fact[],i:number)=>[...facts.slice(0,i),"unknown"];
describe("Eternal Decks — native T0 H14",()=>{
  it("same-color recipe, prior prefix, explicit bicolor selection and recipient",()=>{
    const r=denied("award-no-overflow",happy);
    expect(r).toMatchObject({
      calculation:"Rouge + Rouge + Rouge. Rivière : 0 + 3 = 3 cartes.",
      source:{edition:"Eternal Decks — Livret 1 Règles VF",pages:"10, 13",sha256:"6591a72ff008710b6136b70d1d311974ba1a16214ad1cbc311860b2a5d1869b6"},
    });
    expect(rule.closedMessage).toContain("Aucun joyau");
  });

  it.each([0,1,2,3,4])("river prefix %d",prefix=>{
    const f=[...pre.slice(0,3),prefix,pre[4],...mono,...post];
    if(prefix<2) {
      expect(denied("award-no-overflow",f)).toMatchObject({calculation:`Rouge + Rouge + Rouge. Rivière : ${prefix} + 3 = ${prefix+3} cartes.`});
    } else {
      expect(rule.next(f)?.title).toBe("Carte Rare disponible");
      expect(rule.evaluate(f).status).toBe("not-ready");
      const r=denied("award-overflow-rare",[...f,"yes"]);
      expect(r).toMatchObject({
        source:{pages:"10, 12–13"},
        calculation:`Rouge + Rouge + Rouge. Rivière : ${prefix} + 3 = ${prefix+3} cartes.`,
      });
      abstains([...f,"no"]);
      abstains([...f,"unknown"]);
    }
  });

  it("wrong player and wrong action are reasoned refusals",()=>{
    denied("wrong-proposer",["no"]);
    denied("wrong-action",["yes","no"]);
  });

  it("out-of-scope sequence or already present physical card is not a categorical refusal",()=>{
    abstains(["yes","yes","no"]);
    abstains(["yes","yes","yes",0,"no"]);
    abstains([...pre,"rare"]);
    abstains([...pre,"ability"]);
    expect(rule.evaluate([...pre,"rare"]).message).toContain("ne signifie pas");
  });

  it("only selected color, not another printed color, counts",()=>{
    denied("different-colors",[...pre,"bi-red-blue","blue","mono-red","mono-red"]);
    const question=rule.next([...pre,"bi-red-blue"]);
    expect(question?.input).toEqual({type:"choices",choices:[{value:"red",label:"Rouge"},{value:"blue",label:"Bleu"}]});
    expect(question&&validAnswer(question,"green")).toBe(false);
  });

  it("recipe already used, recipient asleep or recipient already has jewel",()=>{
    denied("recipe-already-used",[...pre,...mono,"yes"]);
    denied("recipient-ineligible",[...pre,...mono,"no","yes","no"]);
    denied("recipient-ineligible",[...pre,...mono,"no","yes","yes","yes"]);
    abstains([...pre,...mono,"no","no"]);
  });

  it("any unknown observation on successful trajectory prevents verdict",()=>{
    for(let i=0;i<happy.length;i++) abstains(unknownAt(happy,i));
    const overflow=[...happy.slice(0,3),2,...happy.slice(4),"yes"];
    abstains(unknownAt(overflow,overflow.length-1));
  });

  it("all strict prefixes need more answers, never a premature decision",()=>{
    for(let i=0;i<happy.length;i++) {
      expect(rule.next(happy.slice(0,i))).not.toBeNull();
      expect(rule.evaluate(happy.slice(0,i)).status).toBe("not-ready");
    }
  });

  it("rejects malformed, impossible, duplicate or unconsumed observations",()=>{
    for(const f of [
      ["yes","yes","yes",-1],["yes","yes","yes",5],["yes","yes","yes",0.5],["yes","yes","yes",NaN],
      ["yes","yes","yes","2"],[...pre,"bi-red-red"],[...pre,"bi-blue-red"],
      [...pre,"bi-red-blue","green"],[...pre,"bi-red-blue","mono-red"],[...pre,"rare","yes"],
      [...happy,"yes"],["no","yes"],[...pre,"mono-purple"],["yes",3],
      Array(19).fill("yes"),
    ]) {
      expect(rule.next(f)).toBeNull();
      expect(rule.evaluate(f)).toMatchObject({status:"clarify"});
    }
  });

  it("enumerates all printed color options and every valid three-card sequence",()=>{
    const printed=rule.next(pre)?.input;
    expect(printed?.type).toBe("choices");
    if(printed?.type!=="choices") throw Error("missing choices");
    expect(new Set(printed.choices.map(c=>c.value)).size).toBe(12);
    const variants:{answers:Fact[];effective:Fact}[]=[];
    for(const choice of printed.choices) {
      if(typeof choice.value!=="string") throw Error("unexpected type");
      if(choice.value.startsWith("mono-")) variants.push({answers:[choice.value],effective:choice.value.slice(5)});
      if(choice.value.startsWith("bi-")) {
        const selected=rule.next([...pre,choice.value])?.input;
        if(selected?.type!=="choices") throw Error("missing bicolor selection");
        expect(selected.choices.length).toBe(2);
        expect(new Set(selected.choices.map(c=>c.value)).size).toBe(2);
        const colors=choice.value.slice(3).split("-");
        expect(selected.choices.map(c=>c.value)).toEqual(colors);
        for(const c of selected.choices) variants.push({answers:[choice.value,c.value],effective:c.value});
      }
    }
    expect(variants).toHaveLength(16);
    let count=0, eligible=0;
    for(const a of variants) for(const b of variants) for(const c of variants) {
      const match=a.effective===b.effective&&b.effective===c.effective;
      const facts=[...pre,...a.answers,...b.answers,...c.answers,...(match?post:[])];
      const result=rule.evaluate(facts);
      if(result.status!=="verdict" || result.code!==(match?"award-no-overflow":"different-colors"))
        throw Error(`Wrong decision: ${JSON.stringify(facts)}`);
      count++;
      if(match) eligible++;
    }
    expect(count).toBe(4096);
    expect(eligible).toBe(256);
  });
});
