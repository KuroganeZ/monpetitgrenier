import {z} from "zod";
import {CATALOGUE_QUERY_MAX} from "@/lib/griotte/qualified-navigation";
import {auth} from "@/auth";
import {catalogueAuthorityEnabled,catalogueScope} from "@/server/griotte-catalogue-authority";
import {catalogueArticle,catalogueBrowse,catalogueMissingPrompt} from "@/lib/griotte/catalogue-authority";
import {qualificationFactsWireSchema} from "@/lib/validation/griotte-consultation";
import {sameOrigin,response,denied,readSessionJson} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
const gameId=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const facts=qualificationFactsWireSchema;
const requestSchema=z.discriminatedUnion("op",[
 z.strictObject({op:z.literal("catalogue"),gameId,query:z.string().max(CATALOGUE_QUERY_MAX),facts}),
 z.strictObject({op:z.literal("article"),gameId,id:z.string().regex(/^[a-z0-9-]{1,100}$/),revision:z.string().regex(/^[a-f0-9]{64}$/),facts}),
]).refine(x=>Object.keys(x.facts).length<=100);
export async function POST(request:Request){
 if(!catalogueAuthorityEnabled())return response(denied,404);
 const owner=(await auth())?.user?.id;if(!owner)return response(denied,401);
 if(!sameOrigin(request))return response(denied,403);
 try{
  const q=requestSchema.safeParse(await readSessionJson(request));if(!q.success)return response(denied,400);
  const s=await catalogueScope(owner,q.data.gameId);if(!s)return response({status:"blocked"},200);
  if(q.data.op==="catalogue")return response(catalogueBrowse(s,q.data.query,q.data.facts),200);
  const a=catalogueArticle(s,q.data.revision,q.data.id,q.data.facts);
  // Only an adaptive prompt leaves the server for an unknown observation.
  return response(a.status==="withheld"?{status:"withheld",state:a.gate.state,prompt:catalogueMissingPrompt(s,a)}:a,200);
 }catch{return response(denied,400);}
}
