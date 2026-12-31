import type { GuideBlock } from "@/lib/validation/rules-guide";
import type { FactKey } from "./consultation-policy";
export const CONSULTATION_BASE = "/griotte/consulter";
export type ConsultationPrompt = { key: FactKey; label: string; help: string };
export type ConsultationItem = { id: string; title: string; href: string };
export type ConsultationArticle = ConsultationItem & {
  status:"article";
  themeId:string;
  body:{essentiel:GuideBlock[];detail:GuideBlock[]};
  titles:Record<string,string>;
  proof:{edition:string;revision:string;doc:string;section:string;pages:number[];sha256:string;printedMapping?:{pdfPages:number[];physicalTotal:number}}[];
};
export type ConsultationResponse =
  | {status:"blocked"|"changed"}
  | {status:"descriptor";descriptor:{gameId:string;version:string;edition:"root-vf-2023"|"eclipse-vf-base"|"eternal-vf-a-debutant"};editionText:string;guideHref:string}
  | {status:"home";themes:{id:string;title:string;group:"general"|"faction"}[]}
  | {status:"theme";items:ConsultationItem[];state:"compatible"|"inconnu"|"incompatible";prompt:ConsultationPrompt|null}
  | {status:"withheld";state:"inconnu"|"incompatible";prompt:ConsultationPrompt|null}
  | ConsultationArticle
  | {status:"valid"};

export const consultationPath=(game:"root"|"eclipse"|"eternal")=>game==="root"?CONSULTATION_BASE:CONSULTATION_BASE+"/"+game;
