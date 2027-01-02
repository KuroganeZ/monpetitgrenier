import {auth} from "@/auth";
import {unifiedGriotteEnabled} from "@/lib/griotte/unified-navigation";
import {searchGriotteCatalog} from "@/server/griotte-unified-search";
import {sameOrigin,response,denied,readSessionJson} from "@/server/griotte-session-http";
import {z} from "zod";
export const dynamic="force-dynamic";
const requestSchema=z.strictObject({query:z.string().trim().min(2).max(100)});
export async function POST(request:Request){
  if(!unifiedGriotteEnabled())return response(denied,404);
  const owner=(await auth())?.user?.id;if(!owner)return response(denied,401);
  if(!sameOrigin(request))return response(denied,403);
  try{
    const parsed=requestSchema.safeParse(await readSessionJson(request));
    if(!parsed.success)return response(denied,400);
    return response({items:await searchGriotteCatalog(owner,parsed.data.query)},200);
  }catch{return response(denied,400);}
}
