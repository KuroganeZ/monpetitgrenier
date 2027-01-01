import {auth} from "@/auth";
import {eclipseReference,eclipseReferenceEnabled} from "@/server/griotte-eclipse-reference";
import {sameOrigin,readSessionJson,response,denied} from "@/server/griotte-session-http";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 if(!eclipseReferenceEnabled())return response(denied,404);
 const owner=(await auth())?.user?.id;if(!owner)return response(denied,401);
 if(!sameOrigin(request))return response(denied,403);
 try{
  const result=await eclipseReference(owner,await readSessionJson(request));
  return response(result,result.status==="changed"?409:result.status==="blocked"||result.status==="out-of-scope"?403:200);
 }catch{return response(denied,400);}
}
