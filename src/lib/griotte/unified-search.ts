import {searchGuide,queryWords} from "@/lib/rules-guide/search";
import type {RulesGuide} from "@/lib/validation/rules-guide";

export type GriotteSearchHit={id:string;title:string;kind:"fiche"|"lexique";detailOnly:boolean};
/** Only navigational labels, never content, excerpts or verdicts. Exclude an
 * explicitly spoiler-marked fiche before any matching/ranking (including
 * negative evidence about its existence). Arcs family is excluded server-side. */
export function griotteSearchHits(guide:RulesGuide,query:string,max=8):GriotteSearchHit[]{
  const text=query.trim().slice(0,100);
  if(text.length<2||queryWords(text).length===0)return [];
  const visible={...guide,fiches:guide.fiches.filter(f=>!f.spoiler)};
  return searchGuide(visible,text).filter(r=>!r.entry.spoiler).slice(0,max).map(r=>({
    id:r.entry.id,title:r.entry.title,kind:r.entry.kind,detailOnly:r.detailOnly,
  }));
}
