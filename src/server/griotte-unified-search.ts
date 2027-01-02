import "server-only";
import {db} from "@/lib/db";
import {rawRulesFamilyRowProtected} from "./griotte-raw-quarantine";
import {parseStoredGuide} from "./rules-guide";
import {griotteSearchHits} from "@/lib/griotte/unified-search";

export async function searchGriotteCatalog(ownerId:string,query:string){
  if(!ownerId||!await db.user.findUnique({where:{id:ownerId},select:{id:true}}))return [];
  // One bounded content query; no N+1 and no full index sent to the browser.
  const rows=await db.rulesGuide.findMany({where:{game:{partedAt:null}},orderBy:{gameId:"asc"},select:{
    gameId:true,content:true,updatedAt:true,
    game:{select:{bggId:true,name:true,slug:true,parentGame:{select:{bggId:true,name:true,slug:true,rulesGuide:{select:{content:true}}}}}}
  }});
  return rows.flatMap(row=>{
    // Family protection is unconditional for this new cross-game surface.
    if(rawRulesFamilyRowProtected({...row.game,rulesGuide:{content:row.content}}))return [];
    const stored=parseStoredGuide(row.gameId,row);if(!stored)return [];
    const hits=griotteSearchHits(stored.guide,query,3);
    return hits.length?[{gameId:row.gameId,titles:hits.map(h=>h.title)}]:[];
  });
}
