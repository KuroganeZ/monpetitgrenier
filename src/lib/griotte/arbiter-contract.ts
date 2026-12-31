// Shared native rule adapter contract. Answers always originate as human observations;
// decision text and sources are never accepted from a client.
export type Fact = string | number;
export type Citation = { edition:string; pages:string; sections:string; sha256:string };
export type Result =
  | {status:"verdict";code:string;message:string;calculation:string;source:Citation}
  | {status:"not-ready"|"clarify"|"closed";message:string};
export type Question = {
  title:string; help:string; prompt?:string;
  input: {type:"choices"; choices:readonly {value:Fact;label:string}[]}
       | {type:"integer";min:number;max:number;label:string};
};
export type Rule = {
  key:"eclipse"|"root"|"eternal";
  bggId:number; version:string; edition:string; editionLabel:string;
  name:string; question:string; description:string;
  closeLabel:string; closedTitle:string; closedMessage:string;
  // next is the only authorized next field. null means ready for confirmation.
  next:(facts:readonly Fact[])=>Question|null;
  // Called only after validated, ordered, explicitly confirmed observations.
  evaluate:(facts:readonly Fact[])=>Result;
};
export const yesNo = {type:"choices",choices:[{value:"yes",label:"Oui"},{value:"no",label:"Non"}]} as const;
export const undecided = (message:string):Result=>({status:"clarify",message});
export function validAnswer(q:Question,fact:Fact):boolean {
  if(fact==="unknown") return true;
  if(q.input.type==="integer") return typeof fact==="number"&&Number.isSafeInteger(fact)&&fact>=q.input.min&&fact<=q.input.max;
  return q.input.choices.some(c=>c.value===fact);
}
