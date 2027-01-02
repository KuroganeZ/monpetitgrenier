import Link from "next/link";
import {auth} from "@/auth";
import {getSafeSessionModes,getSafeBaseLearning} from "@/server/griotte-safe-store";
import {RulesQuarantineNotice} from "./rules-quarantine-notice";
import {griotteGameHref,unifiedGriotteEnabled} from "@/lib/griotte/unified-navigation";
import {buttonVariants} from "@/components/ui/button";

export async function OwnerQuarantineNotice({gameId}:{gameId:string}){
 const owner=(await auth())?.user?.id;
 const modes=owner?await getSafeSessionModes(owner,gameId):[];
 const unified=unifiedGriotteEnabled();
 const learn=owner?!!await getSafeBaseLearning(owner,gameId):false;
 if(!modes.length&&!learn)return <RulesQuarantineNotice/>;
 return <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
  <h2 className="font-heading text-lg font-semibold">Consulter avec Griotte</h2>
  <p className="text-sm text-muted-foreground">Retrouve les règles vérifiées pour ton mode de jeu, sans révéler la suite de la campagne.</p>
  {learn&&<Link href={unified?griotteGameHref(gameId,"apprendre"):`/library/${gameId}/guide/decouvrir`} prefetch={false} className={buttonVariants({size:"lg",variant:"outline"})}>Apprendre le jeu de base</Link>}
  {!!modes.length&&<Link href={unified?griotteGameHref(gameId):`/library/${gameId}/griotte`} prefetch={false} className={buttonVariants({size:"lg"})}>Ouvrir Griotte</Link>}
 </section>;
}
