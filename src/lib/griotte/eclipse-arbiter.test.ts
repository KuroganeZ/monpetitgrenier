import {describe,it,expect} from "vitest";
import { initial, transition, verdict, replay, commandSchema, requiredSteps, type Event } from "./eclipse-arbiter";
function use(events:Event[]){let state=initial();for(const e of events){const n=transition(state,e);expect(n).not.toBeNull();state=n!;}return state;}
const answer=(step:number,value:number|string):Event=>({type:"answer",step,value});
const confirm:Event={type:"confirm"};
describe("E1 native H13",()=>{
  it("portage exhaustif faces et bonus 0–10 (484 calculs numériques, 2 faces automatiques)",()=>{
    for(let d=2;d<=5;d++)for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
      const s=use([answer(0,"yes"),answer(1,d),answer(2,a),answer(3,b),confirm]);
      expect(verdict(s)).toMatchObject({status:"verdict",code:d+a-b>=6?"hit":"miss",calculation:`${d} + ${a} − ${b} = ${d+a-b} ; seuil 6.`});
    }
    for(const d of [1,6]){const s=use([answer(0,"yes"),answer(1,d),confirm]);expect(verdict(s)).toMatchObject({status:"verdict",code:d===6?"hit":"miss"});}
  });
  it.each(["no","unknown"])("hors périmètre %s",v=>expect(verdict(use([answer(0,v),confirm])).status).toBe("clarify"));
  it.each([1,2,3])("inconnu à l'étape %d",i=>{
    const f=["yes",4,3,1];f[i]="unknown";
    expect(verdict(use([...f.slice(0,requiredSteps(f)).map((v,j)=>answer(j,v)),confirm])).status).toBe("clarify");
  });
  it("retour destructif du suffixe et preuve révoquée",()=>{
    const s=use([answer(0,"yes"),answer(1,4),answer(2,3),answer(3,1),confirm]);
    expect(verdict(s)).toMatchObject({code:"hit"});
    const edited=transition(s,{type:"rewind",step:1})!;
    expect(edited).toEqual({facts:["yes"],phase:"draft"});
    expect(verdict(edited).status).toBe("not-ready");
    expect(transition(edited,answer(2,3))).toBeNull();
    expect(transition(edited,confirm)).toBeNull();
    const corrected=[answer(1,3),answer(2,3),answer(3,1),confirm].reduce((x,e)=>transition(x,e)!,edited);
    expect(verdict(corrected)).toMatchObject({code:"miss"});
  });
  it("résolution terminale ; aucune réécriture",()=>{
    const s=use([answer(0,"yes"),answer(1,6),confirm,{type:"resolve"}]);
    expect(verdict(s).status).toBe("closed");
    for(const e of [answer(0,"yes"),confirm,{type:"resolve"},{type:"rewind",step:0}])expect(transition(s,e)).toBeNull();
  });
  it("refuse les champs hors frontière et les états mal formés",()=>{
    for(const v of [0,7,1.1,"4",-1])expect(transition({facts:["yes"],phase:"draft"},answer(1,v))).toBeNull();
    expect(transition(initial(),{type:"answer",step:0,value:"yes",user:"forged"})).toBeNull();
    expect(commandSchema.safeParse({id:"00000000-0000-4000-8000-000000000001",revision:0,ownerId:"other",event:confirm}).success).toBe(false);
  });
  it("relecture ordonnée, sans saut ni duplication",()=>{
    const e=[answer(0,"yes"),answer(1,4),answer(2,3),answer(3,1),confirm].map((payload,i)=>({revision:i+1,payload}));
    expect(verdict(replay(5,e)!)).toMatchObject({code:"hit"});
    expect(replay(4,e)).toBeNull();
    expect(replay(4,e.slice(1))).toBeNull();
    expect(replay(5,[...e.slice(0,4),e[3]])).toBeNull();
    expect(replay(1,[{revision:1,payload:confirm}])).toBeNull();
  });
  it("pas de verdict sans confirmation ni résolution d’un inconnu",()=>{
    expect(verdict(initial()).status).toBe("not-ready");
    expect(transition(initial(),confirm)).toBeNull();
    expect(transition(use([answer(0,"unknown"),confirm]),{type:"resolve"})).toBeNull();
  });
});
