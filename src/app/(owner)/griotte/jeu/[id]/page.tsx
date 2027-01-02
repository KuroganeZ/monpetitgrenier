import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { GriotteEssentials, GriotteModes } from "@/components/rules-guide/griotte-unified-nav";
import { Mascot } from "@/components/shared/mascot";
import { getRulesGuide } from "@/server/rules-guide";
import { rawRulesFamilyProtected } from "@/server/griotte-raw-quarantine";
import { getSafeBaseLearning, getSafeSessionModes } from "@/server/griotte-safe-store";
import { consultationOwnerGameId } from "@/server/griotte-consultation";
import { catalogueRegistered } from "@/server/griotte-catalogue-authority";
import { eclipseReferenceEnabled, eclipseReferenceOwnerGameId } from "@/server/griotte-eclipse-reference";
import { pilotGames } from "@/server/griotte-arbiter";
import { getLiveParty } from "@/server/griotte-party";
import { CONSULTATION_REGISTRY, type ConsultationGame } from "@/lib/griotte/consultation-pin";
import {griotteSearchHits} from "@/lib/griotte/unified-search";
import { findSetupFiche } from "@/lib/rules-guide/navigation";
import { griotteArbiterHref, griotteGameHref, parseGriotteMode, unifiedGriotteEnabled } from "@/lib/griotte/unified-navigation";
import { GuideText } from "@/components/rules-guide/guide-content";
import { makeGuideLinks } from "@/components/rules-guide/guide-links";
import { GuideLearningPath } from "@/components/rules-guide/guide-learning";
import { SafeGriotteLearning } from "@/components/rules-guide/safe-griotte-learning";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";

export const dynamic = "force-dynamic";
export default async function GriotteGame({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{mode?:string|string[];party?:string|string[];q?:string|string[]}>}){
  if(!unifiedGriotteEnabled())notFound();
  const ownerId=(await auth())?.user?.id;if(!ownerId)redirect("/login");
  const {id}=await params;
  const sp=await searchParams;
  const mode=parseGriotteMode(sp.mode);
  const query=typeof sp.q==="string"?sp.q.trim().slice(0,100):"";
  const game=await db.game.findFirst({where:{id,partedAt:null},select:{id:true,name:true,bggId:true,parentGameId:true,thumbnailUrl:true,imageUrl:true}});
  if(!game)notFound();
  const party=typeof sp.party==="string"?await getLiveParty(ownerId,sp.party):null;
  if(sp.party&&(!party||party.gameId!==id))notFound();
  const protectedRules=await rawRulesFamilyProtected(id);
  const base=`/library/${encodeURIComponent(id)}/guide`;
  const protectedHref=`/library/${encodeURIComponent(id)}/griotte`;
  // Never deserialize a protected raw guide on this surface.
  const protectedModes=protectedRules?await getSafeSessionModes(ownerId,id):[];
  const safeLearning=protectedRules&&!!await getSafeBaseLearning(ownerId,id);
  const stored=protectedRules?null:await getRulesGuide(id);
  if(!stored&&!protectedModes.length&&!safeLearning)notFound();
  const guide=stored?.guide;
  const selectedKey=game.parentGameId===null?(Object.keys(CONSULTATION_REGISTRY) as ConsultationGame[]).find(k=>CONSULTATION_REGISTRY[k].bggId===game.bggId):undefined;
  const qualifiedId=selectedKey&&!protectedRules?(selectedKey==="eclipse"&&eclipseReferenceEnabled()?await eclipseReferenceOwnerGameId(ownerId):await consultationOwnerGameId(ownerId,selectedKey)):null;
  const reference=qualifiedId===id&&selectedKey?`/griotte/consulter${selectedKey==="root"?"":"/"+selectedKey}`:null;
  const catalogueReference=!protectedRules&&!selectedKey&&await catalogueRegistered(ownerId,id)?`/griotte/catalogue/${encodeURIComponent(id)}`:null;
  const pilot=protectedRules?null:(await pilotGames(ownerId)).find(g=>g.id===id);
  const setup=guide?findSetupFiche(guide):null;
  const href=(m:NonNullable<typeof mode>)=>griotteGameHref(id,m)+(party?`&party=${encodeURIComponent(party.id)}`:"")+(m==="materiel"?"#materiel":"");
  const destinations={
    objectif:guide?href("objectif"):safeLearning?href("objectif"):undefined,
    materiel:guide?.apprentissageV1||setup||safeLearning?href("materiel"):undefined,
    apprendre:guide||safeLearning?href("apprendre"):undefined,
    consulter:reference??(catalogueReference?catalogueReference+(party?`?party=${encodeURIComponent(party.id)}`:""):undefined)??(protectedModes.length?protectedHref:guide?base+"/partie":undefined),
    arbitrer:pilot?griotteArbiterHref(id,party?.id):undefined,
  };
  if(mode==="consulter"&&destinations.consulter&&!query)redirect(destinations.consulter);
  if(mode==="consulter"&&query&&catalogueReference)redirect(catalogueReference+"?q="+encodeURIComponent(query)+(party?`&party=${encodeURIComponent(party.id)}`:""));
  if(mode==="consulter"&&query&&reference&&selectedKey==="eclipse")redirect(reference+"?q="+encodeURIComponent(query));
  const matches=query&&guide?griotteSearchHits(guide,query):[];
  if(mode==="arbitrer"&&destinations.arbitrer)redirect(destinations.arbitrer);
  const goal=guide?.jeu.introduction?.objectif??guide?.jeu.objectif;
  const goalFiche=guide?.jeu.introduction?.fiche;
  const lesson=mode==="apprendre"||mode==="materiel";
  return <div className="mx-auto max-w-6xl min-w-0 space-y-4 py-4">
    <nav aria-label="Fil d’Ariane" className="flex min-w-0 flex-wrap items-center gap-2 text-sm"><Link href="/griotte" className="inline-flex min-h-11 items-center font-semibold text-primary">Griotte</Link><span aria-hidden>›</span><Link href={griotteGameHref(id)+(party?`?party=${encodeURIComponent(party.id)}`:"")} className="inline-flex min-h-11 items-center font-semibold">{game.name}</Link></nav>
    <header className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 sm:p-5">
      <span className="relative size-16 shrink-0 overflow-hidden rounded-lg sm:size-24">{game.imageUrl||game.thumbnailUrl?<GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} fit="contain" sizes="96px"/>:<GamePlaceholder name={game.name} size="sm" className="size-full"/>}</span>
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{party?`Partie liée · ${party.roster.length} joueurs`:"Hors partie"}</p><h1 className="font-heading text-xl font-bold break-words sm:text-3xl">{game.name}</h1>{protectedRules&&<span className="text-xs text-muted-foreground">Consultation protégée · sans spoilers</span>}</div><Mascot state="chercher" size={48}/>
    </header>
    <GriotteEssentials destinations={destinations} selected={mode}/>
    <GriotteModes destinations={destinations} selected={mode}/>
    {mode==="objectif"&&guide&&<section aria-label="But du jeu" className="space-y-3 rounded-xl border bg-card p-4"><h2 className="font-heading text-xl font-bold">But du jeu</h2>{goal?<p className="leading-relaxed"><GuideText text={goal} links={makeGuideLinks(base,guide)}/></p>:<p>Le but du jeu n’est pas encore documenté dans ce guide.</p>}{goalFiche&&guide.fiches.some(f=>f.id===goalFiche)&&<Link href={`${base}/fiche/${encodeURIComponent(goalFiche)}`} className="inline-flex min-h-11 items-center font-semibold text-primary underline">Voir la règle détaillée</Link>}</section>}
    {mode==="objectif"&&safeLearning&&<section className="rounded-xl border bg-card p-4"><h2 className="font-heading font-bold">But du jeu · jeu de base</h2><p className="text-sm text-muted-foreground">La règle est chargée depuis le parcours de base vérifié.</p><SafeGriotteLearning gameId={id} goalOnly continueHref={href("apprendre")}/></section>}
    {lesson&&guide?.apprentissageV1&&<GuideLearningPath pack={guide.apprentissageV1} base={base} gameName={game.name} initialContext={party?{joueurs:party.roster.length,mode:null,modules:null}:undefined} lockedPlayers={party?.roster.length} rulesHref={destinations.consulter} materialOnly={mode==="materiel"} continueHref={href("apprendre")}/>}
    {lesson&&safeLearning&&<SafeGriotteLearning gameId={id} materialOnly={mode==="materiel"} continueHref={href("apprendre")}/>}
    {lesson&&guide&&!guide.apprentissageV1&&<section className="space-y-2 rounded-xl border bg-card p-4"><p>Ce jeu possède un guide thématique, mais pas encore de parcours illustré.</p>{setup&&<Link href={`${base}/fiche/${encodeURIComponent(setup.id)}`} className="inline-flex min-h-11 items-center text-primary underline">Mise en place documentée</Link>}<Link href={base+"/decouvrir"} className="block min-h-11 font-semibold text-primary">Parcours existant</Link></section>}
    {mode==="consulter"&&destinations.consulter&&<section className="rounded-xl border bg-card p-4"><h2 className="font-heading text-lg font-bold">Consulter</h2><p className="text-sm text-muted-foreground">{reference||protectedModes.length?"Les références disponibles sont vérifiées dans leur périmètre.":"Guide général · ne constitue pas un arbitrage vérifié."}</p>{query&&<div className="space-y-2"><p className="font-semibold">Résultats pour « {query} »</p><p className="text-xs text-muted-foreground">Repères du guide : la règle n’est présentée comme vérifiée qu’après contrôle du contexte et de la source.</p>{matches.map(f=><Link key={f.kind+f.id} href={f.kind==="lexique"?base+"?q="+encodeURIComponent(query):reference?reference+"/fiche/"+encodeURIComponent(f.id):base+"/fiche/"+encodeURIComponent(f.id)+(f.detailOnly?"?vue=detail":"")} prefetch={false} className="block min-h-11 rounded-lg border p-3 font-medium">{f.title}</Link>)}</div>}<Link href={query&&!reference&&!protectedRules?base+"?q="+encodeURIComponent(query):destinations.consulter} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-primary">Ouvrir les règles →</Link></section>}
    {mode==="arbitrer"&&<section className="rounded-xl border bg-card p-4"><h2 className="font-heading text-lg font-bold">Arbitrer</h2>{destinations.arbitrer?<Link href={destinations.arbitrer} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-primary">Choisir une situation →</Link>:<p>Aucun arbitre qualifié pour ce jeu. Consulte les règles disponibles.</p>}</section>}
    <Link href={`/library/${encodeURIComponent(id)}?onglet=regles`} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline">Fiche du jeu et sources</Link>
  </div>;
}
