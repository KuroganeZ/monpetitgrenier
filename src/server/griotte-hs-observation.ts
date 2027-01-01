import "server-only";
import {z} from "zod";

export const hsEventSchema=z.strictObject({
 kind:z.enum(["confirm-card","revoke-card","close"]),actor:z.string().min(1).max(100),
 revision:z.number().int().min(2).max(2147483647),card:z.literal("mystique").optional(),
 confirmation:z.literal("observed-at-table")
});
export type HsEvent=z.infer<typeof hsEventSchema>;
export const hsHistorySchema=z.array(hsEventSchema).max(256);
type ObservedState={mode:unknown;owner:unknown;phase:unknown;act:unknown;active:unknown;revision:unknown;revealed:unknown;hsEvents?:unknown};
// Prior H&S sessions never had a supported observation mutation: only an
// empty revision-one session may enter the new event format.
export function validHsObservation(state:ObservedState):boolean{
 if(!Array.isArray(state.revealed))return false;
 if(state.mode!=="heros-savoirs")return state.hsEvents===undefined&&state.revealed.length===0;
 if(state.act!==1||typeof state.owner!=="string")return false;
 if(state.hsEvents===undefined)return state.revision===1&&state.phase==="setup"&&state.active===true&&state.revealed.length===0;
 const history=hsHistorySchema.safeParse(state.hsEvents);
 if(!history.success||state.revision!==history.data.length+1)return false;
 let visible=false,closed=false;
 for(const [index,e] of history.data.entries()){
  if(closed||e.actor!==state.owner||e.revision!==index+2)return false;
  if(e.kind==="close"){if(e.card!==undefined)return false;visible=false;closed=true;continue;}
  if(e.card!=="mystique"||(e.kind==="confirm-card")===visible)return false;
  visible=e.kind==="confirm-card";
 }
 return state.active===!closed&&state.phase===(closed?"closed":"setup")&&
  (visible?state.revealed.length===1&&
   typeof state.revealed[0]==="object"&&state.revealed[0]!==null&&
   Object.keys(state.revealed[0]).length===2&&state.revealed[0].card==="mystique"&&state.revealed[0].act===1:state.revealed.length===0);
}
export function normalizedPrintedLabel(label:unknown){
 return typeof label==="string"&&label.length<=100?label.normalize("NFKD").replace(/\p{M}/gu,"").trim().replace(/\s+/gu," ").toLocaleLowerCase("fr-FR"):null;
}
