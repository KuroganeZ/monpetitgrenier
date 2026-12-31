import {z} from "zod";
import {normalizePlayerName} from "@/lib/player-name";

export const rosterSchema=z.array(z.string().trim().min(1).max(40)).min(1).max(12).refine(a=>a.every(n=>normalizePlayerName(n).length>0)&&new Set(a.map(normalizePlayerName)).size===a.length,"Les joueurs doivent être distincts.");
export const partySchema=z.strictObject({id:z.uuid(),gameId:z.string().min(1).max(100),startedAt:z.iso.datetime(),roster:rosterSchema});
export const bindingSchema=z.strictObject({partyId:z.uuid(),turn:z.number().int().min(1).max(1000),actorSeat:z.number().int().min(1).max(12),ordinal:z.number().int().min(1).max(1000),dieOrdinal:z.number().int().min(0).max(1000)});
export type BindingInput=z.infer<typeof bindingSchema>;
export type BindingView=BindingInput&{eventId:string;roster:string[];actor:string;orientedRoster:string[];startedAt:string;};
export type LivePartyView={id:string;gameId:string;gameName:string;rule:"eclipse"|"root"|"eternal";startedAt:string;roster:string[];events:{caseId:string;ruleVersion?:string;turn:number;actorSeat:number;ordinal:number;dieOrdinal:number;resolved:boolean}[]};
export function sameRoster(left:readonly string[],right:readonly string[]){return left.length===right.length&&left.every((v,i)=>normalizePlayerName(v)===normalizePlayerName(right[i]));}
export function eventCoordinate(kind:"eclipse"|"root"|"eternal",input:BindingInput,roster:string[]){
  if(!bindingSchema.safeParse(input).success||!rosterSchema.safeParse(roster).success||input.actorSeat>roster.length||((kind==="eclipse")!==(input.dieOrdinal>0)))return null;
  if(kind==="root"&&(roster.length<2||roster.length>6))return null;
  return {partyId:input.partyId,kind,turn:input.turn,actorSeat:input.actorSeat,ordinal:input.ordinal,dieOrdinal:input.dieOrdinal};
}
export function orientedRoster(roster:readonly string[],actorSeat:number):string[]{
  return [...roster.slice(actorSeat-1),...roster.slice(0,actorSeat-1)];
}
