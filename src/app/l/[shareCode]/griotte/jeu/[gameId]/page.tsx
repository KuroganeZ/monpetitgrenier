import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GriotteEssentials, GriotteGameHeader, GriotteModes } from "@/components/rules-guide/griotte-unified-nav";
import { GuideText } from "@/components/rules-guide/guide-content";
import { makeGuideLinks } from "@/components/rules-guide/guide-links";
import { GuideLearningPath } from "@/components/rules-guide/guide-learning";
import { getRulesGuideForLibraryShare } from "@/server/rules-guide";
import { getGameForLibraryShare } from "@/server/games";
import { resolveLibraryAccess } from "@/server/library-share";
import { catalogueRegistered } from "@/server/griotte-catalogue-authority";
import { findSetupFiche } from "@/lib/rules-guide/navigation";
import { parseGriotteMode } from "@/lib/griotte/unified-navigation";
import { CATALOGUE_QUERY_MAX } from "@/lib/griotte/qualified-navigation";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";

export const dynamic="force-dynamic";
export default async function GuestGriotteGame({params,searchParams}:{params:Promise<{shareCode:string;gameId:string}>;searchParams:Promise<{mode?:string|string[];q?:string|string[]}>}){
  const {shareCode,gameId}=await params;
  const root=`/l/${shareCode}`,hub=`${root}/griotte/jeu/${encodeURIComponent(gameId)}`,gameHref=`${root}/jeux/${encodeURIComponent(gameId)}`,base=gameHref+"/guide";
  const rl=checkRateLimit(`guest-griotte-game:${shareCode}`,{limit:120,windowMs:60_000});
  if(!rl.allowed)return <RateLimited retryAfterMs={rl.retryAfterMs} backHref={root+"/griotte"} backLabel="Griotte"/>;
  const access=await resolveLibraryAccess(shareCode);if(!access?.workspace)notFound();
  const [game,stored]=await Promise.all([getGameForLibraryShare(shareCode,gameId),getRulesGuideForLibraryShare(shareCode,gameId)]);
  if(!game?.workspace||!stored)notFound();
  const qualified=await catalogueRegistered(access.ownerId,gameId);
  const guide=stored.guide,sp=await searchParams,mode=parseGriotteMode(sp.mode);
  const current=await resolveLibraryAccess(shareCode);if(!current?.workspace||current.ownerId!==access.ownerId)notFound();
  const query=typeof sp.q==="string"?sp.q.trim().slice(0,CATALOGUE_QUERY_MAX):"";
  const visibleGuide={...guide,fiches:guide.fiches.filter(f=>!f.spoiler)};
  const goalLinks={...makeGuideLinks(base,visibleGuide),restrictToTitles:true,hideUnavailableLabels:true};
  const setup=findSetupFiche(visibleGuide),goal=guide.jeu.introduction?.objectif??guide.jeu.objectif,goalFiche=guide.jeu.introduction?.fiche;
  const href=(m:string)=>hub+"?mode="+m;
  const consultation=qualified?`${root}/griotte/reference/${encodeURIComponent(gameId)}`:base+"/partie";
  const destinations={objectif:href("objectif"),materiel:guide.apprentissageV1||setup?href("materiel"):undefined,apprendre:href("apprendre"),consulter:href("consulter")};
  const rawHref=query?base+"?q="+encodeURIComponent(query.slice(0,100)):base+"/partie";
  if(mode==="consulter"&&qualified)redirect(query?consultation+"?q="+encodeURIComponent(query):consultation);
  const lesson=mode==="apprendre"||mode==="materiel";
  return <div className="mx-auto max-w-6xl min-w-0 space-y-4 py-4">
    <nav aria-label="Fil d’Ariane" className="flex min-w-0 flex-wrap items-center gap-2 text-sm"><Link prefetch={false} href={root+"/griotte"} className="inline-flex min-h-11 items-center font-semibold text-primary">Griotte</Link><span aria-hidden>›</span><Link prefetch={false} href={hub} className="inline-flex min-h-11 items-center font-semibold">{game.name}</Link></nav>
    <GriotteGameHeader game={game} label="Hors partie · Lecture seule"/>
    <GriotteEssentials destinations={destinations} selected={mode}/>
    <GriotteModes destinations={destinations} selected={mode} guest/>
    {mode==="objectif"&&<section aria-label="But du jeu" className="space-y-3 rounded-xl border bg-card p-4"><h2 className="font-heading text-xl font-bold">But du jeu</h2>{goal?<p className="leading-relaxed"><GuideText text={goal} links={goalLinks}/></p>:<p>Le but du jeu n’est pas encore documenté dans ce guide.</p>}{goalFiche&&visibleGuide.fiches.some(f=>f.id===goalFiche)&&<Link href={base+"/fiche/"+encodeURIComponent(goalFiche)} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-primary underline">Voir la règle détaillée</Link>}</section>}
    {!qualified&&<section aria-label="Qualification documentaire" className="space-y-2 rounded-xl border bg-card p-4"><h2 className="font-heading font-semibold">Guide documentaire non qualifié</h2><p className="text-sm text-muted-foreground">Ce guide peut être lu, mais aucune réponse vérifiée ni aucun verdict ne sont disponibles sur ce parcours. Les références du guide sont indicatives.</p>{mode==="consulter"&&<Link href={rawHref} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-primary underline">Lire le guide non qualifié</Link>}</section>}
    {lesson&&guide.apprentissageV1&&<GuideLearningPath pack={guide.apprentissageV1} base={base} gameName={game.name} rulesHref={qualified?consultation:href("consulter")} materialOnly={mode==="materiel"} continueHref={href("apprendre")}/>}
    {lesson&&!guide.apprentissageV1&&<section className="space-y-2 rounded-xl border bg-card p-4"><p>Ce jeu possède un guide thématique, mais pas encore de parcours illustré.</p>{setup&&<Link href={base+"/fiche/"+encodeURIComponent(setup.id)} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">Mise en place documentée</Link>}<Link href={base+"/decouvrir"} prefetch={false} className="block min-h-11 font-semibold text-primary">Parcours existant</Link></section>}
    {mode==="arbitrer"&&<p className="rounded-xl border bg-card p-4">L’arbitrage d’une situation de partie reste réservé à l’hôte. Tu peux consulter la documentation accessible.</p>}
    <Link href={gameHref+"?onglet=regles"} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline">Fiche du jeu et sources</Link>
  </div>;
}
