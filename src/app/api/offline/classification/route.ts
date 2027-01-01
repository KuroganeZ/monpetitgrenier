import {auth} from "@/auth";
import {db} from "@/lib/db";
import {offlineTarget, OFFLINE_POLICY} from "@/lib/offline-classification";
import {rawRulesFamilyProtected} from "@/server/griotte-raw-quarantine";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const result=(allowed:boolean,status=200)=>Response.json({allowed,policy:OFFLINE_POLICY},{status,headers:{
  "Cache-Control":"private, no-store, max-age=0",
  "Vary":"Cookie",
  "X-Content-Type-Options":"nosniff"
}});
export async function GET(request:Request) {
  try {
    const principal=(await auth())?.user?.id;
    if(!principal||!await db.user.findUnique({where:{id:principal},select:{id:true}})) return result(false,401);
    const params=new URL(request.url).searchParams;
    if([...params.keys()].length!==1||!params.has("path")) return result(false,400);
    const target=offlineTarget(params.get("path")??"");
    if(!target) return result(false,400);
    const gameId=target.kind==="game"?target.id:(await db.gameRulebook.findUnique({where:{id:target.id},select:{gameId:true}}))?.gameId;
    if(!gameId||await rawRulesFamilyProtected(gameId))return result(false);
    return result(true);
  } catch {return result(false,503);}
}
