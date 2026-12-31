import type { GuideBlock } from "@/lib/validation/rules-guide";
import type { FactKey } from "./consultation-policy";
import type { ConsultationDescriptor } from "@/lib/validation/griotte-consultation";
export const CONSULTATION_BASE = "/griotte/consulter";
export type ConsultationPrompt = { key: FactKey; label: string; help: string; input?:
  {kind:"boolean"}|{kind:"integer";min:number;max:number}|{kind:"enum";options:{value:string;label:string}[]} };
export type ConsultationItem = { id: string; title: string; href: string };
export type ConsultationArticle = ConsultationItem & {
  status:"article";
  themeId:string;
  qualification?:"v1";
  projectionReview?:{statementSha:string;scopeReviewSha:string};
  notice?:string;
  body:{essentiel:GuideBlock[];detail:GuideBlock[]};
  titles:Record<string,string>;
  proof:{edition:string;revision:string;doc:string;section:string;pages:number[];sha256:string;packSha?:string;anchorId?:string;printedMapping?:{pdfPages:number[];physicalTotal:number}}[];
};
export type ConsultationResponse =
  | {status:"blocked"|"changed"}
  | {status:"descriptor";descriptor:ConsultationDescriptor;editionText:string;guideHref:string;counts?:{qualified:number;total:number}}
  | {status:"home";themes:{id:string;title:string;group:"general"|"faction"}[]}
  | {status:"theme";items:ConsultationItem[];state:"compatible"|"inconnu"|"incompatible";prompt:ConsultationPrompt|null}
  | {status:"withheld";state:"inconnu"|"incompatible";prompt:ConsultationPrompt|null;reason?:string}
  | ConsultationArticle
  | {status:"valid"};

export const consultationPath=(game:"root"|"eclipse"|"eternal"|"arcs")=>game==="root"?CONSULTATION_BASE:CONSULTATION_BASE+"/"+game;

// Presentation only. These labels do not derive one declared fact from
// another or alter the wire enum. Other editions retain their current copy.
export function rootSetupPrompt(game:string,key:FactKey,values:readonly string[]):ConsultationPrompt|null{
  if(game!=="root")return null;
  if(key==="mode"){
    return {key,label:"Quelle mise en place globale utilisez-vous ?",help:"Vérifie la méthode choisie avant la partie : la mise en place standard (§5.1) ou la mise en place avancée (appendice A). En standard, les instructions de faction s’appliquent. En avancée, le groupe choisit entre instructions standard et cartes de mise en place.",input:{kind:"enum",options:values.map(value=>({value,label:value==="standard"?"Mise en place standard":value==="alternate"?"Mise en place avancée":value}))}};
  }
  if(key==="setup-method"){
    return {key,label:"Comment installez-vous les factions ?",help:"Vérifie si vous suivez les instructions du plateau de faction ou une carte de mise en place avancée issue de Maraude. En mise en place avancée, les deux méthodes sont possibles.",input:{kind:"enum",options:values.map(value=>({value,label:value==="standard"?"Instructions standard":value==="cards"?"Carte de mise en place":value}))}};
  }
  return null;
}

export function rootSetupFactLabel(game:string,key:string,value:unknown):string|null{
  if(game!=="root")return null;
  if(key==="mode"){
    const label=value==="standard"?"standard":value==="alternate"?"avancée":value==="unknown"?"inconnue":null;
    return label===null?null:"Mise en place globale : "+label;
  }
  if(key==="setup-method"){
    const label=value==="standard"?"instructions standard":value==="cards"?"carte":value==="unknown"?"inconnue":null;
    return label===null?null:"Installation des factions : "+label;
  }
  return null;
}
