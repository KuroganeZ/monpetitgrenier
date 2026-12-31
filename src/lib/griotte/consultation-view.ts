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

export const consultationPath=(game:"root"|"eclipse"|"eternal")=>game==="root"?CONSULTATION_BASE:CONSULTATION_BASE+"/"+game;
