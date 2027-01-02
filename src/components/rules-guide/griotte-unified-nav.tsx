import Link from "next/link";
import { ArrowRight, BookOpen, Boxes, Compass, Scale, Search, Target } from "lucide-react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { Mascot } from "@/components/shared/mascot";
import { griotteGameHref, type GriotteMode } from "@/lib/griotte/unified-navigation";
import type { ReactNode } from "react";

const labels = {
  objectif: { title: "But du jeu", detail: "Objectif et victoire", icon: Target },
  materiel: { title: "Mise en place", detail: "Matériel et préparation", icon: Boxes },
  apprendre: { title: "Apprendre", detail: "Préparer puis découvrir le jeu", icon: Compass },
  consulter: { title: "Consulter", detail: "Trouver une règle, sa source et ses exceptions", icon: BookOpen },
  arbitrer: { title: "Arbitrer", detail: "Vérifier une situation observée", icon: Scale },
};
type Destinations = Partial<Record<GriotteMode, string>>;
function Action({mode, href, selected=false, unavailable}: {mode: GriotteMode; href?: string; selected?: boolean; unavailable?:string}) {
  const {title,detail,icon:Icon}=labels[mode];
  const body=<><Icon className="size-5 shrink-0 text-primary" aria-hidden/><span className="min-w-0 flex-1"><strong className="block leading-tight">{title}</strong><span className="block text-xs leading-snug text-muted-foreground">{href ? detail : unavailable ?? "Pas encore disponible pour ce jeu"}</span></span>{href&&<ArrowRight className="size-4 shrink-0" aria-hidden/>}</>;
  const style="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border bg-card p-3 text-left";
  return href?<Link prefetch={false} aria-current={selected?"page":undefined} href={href} className={style+" hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"+(selected?" border-primary":"")}>{body}</Link>:<div className={style+" opacity-70"}>{body}</div>;
}

export function GriotteEssentials({destinations,selected}:{destinations:Destinations;selected?:GriotteMode|null}){
  return <section aria-label="Raccourcis essentiels" className="space-y-2"><h2 className="font-heading text-base font-semibold">Les essentiels</h2><div className="grid gap-2 min-[380px]:grid-cols-2"><Action mode="objectif" href={destinations.objectif} selected={selected==="objectif"}/><Action mode="materiel" href={destinations.materiel} selected={selected==="materiel"}/></div></section>;
}
export function GriotteModes({destinations,selected,guest=false}:{destinations:Destinations;selected?:GriotteMode|null;guest?:boolean}){
  return <section aria-label="Modes Griotte" className="grid min-w-0 gap-2 md:grid-cols-3">{(["apprendre","consulter","arbitrer"] as const).map(mode=><Action key={mode} mode={mode} href={destinations[mode]} selected={selected===mode} unavailable={guest&&mode==="arbitrer"?"Réservé aux sessions de l’hôte":undefined}/>)}</section>;
}
export function GriotteHome({children,parties,intent,guestBase}:{children:ReactNode;parties:ReactNode;intent:GriotteMode|null;guestBase?:string}){
  const href=(mode:GriotteMode)=>`${guestBase??""}/griotte?mode=${mode}#choisir-jeu`;
  return <div className="mx-auto max-w-6xl min-w-0 space-y-5 py-4">
    <header className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-primary">Mon Petit Grenier · Club 57</p><h1 className="text-title">Griotte</h1><p className="mt-1 text-sm text-muted-foreground">{guestBase?"Comprendre un jeu. Retrouver une règle et sa source.":"Comprendre un jeu. Retrouver une règle. Trancher à table."}</p></div><Mascot state="chercher" size={80}/>
    </header>
    <GriotteEssentials destinations={{objectif:href("objectif"),materiel:href("materiel")}} selected={intent}/>
    {parties}
    <GriotteModes destinations={{apprendre:href("apprendre"),consulter:href("consulter"),arbitrer:guestBase?undefined:href("arbitrer")}} selected={intent} guest={!!guestBase}/>
    <section id="choisir-jeu" className="scroll-mt-20 space-y-2"><h2 className="font-heading text-lg font-bold flex items-center gap-2"><Search className="size-5 text-primary" aria-hidden/>{intent?`Choisir un jeu · ${labels[intent].title}`:"Choisir un jeu"}</h2>{children}</section>
  </div>;
}

export function GriotteGameHeader({game,label,protectedRules=false}:{game:{name:string;imageUrl:string|null;thumbnailUrl:string|null};label:string;protectedRules?:boolean}){
  return <header className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 sm:p-5">
      <span className="relative size-16 shrink-0 overflow-hidden rounded-lg sm:size-24">{game.imageUrl||game.thumbnailUrl?<GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} fit="contain" sizes="96px"/>:<GamePlaceholder name={game.name} size="sm" className="size-full"/>}</span>
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{label}</p><h1 className="font-heading text-xl font-bold break-words sm:text-3xl">{game.name}</h1>{protectedRules&&<span className="text-xs text-muted-foreground">Consultation protégée · sans spoilers</span>}</div><Mascot state="chercher" size={48}/>
    </header>;
}

/** Shared compact navigation on the business surfaces; contexts are not
 * inferred, and returning to a rule never declares an observation. */
export function GriotteModeStrip({gameId,partyId,mode,guestBase}:{gameId:string;partyId?:string;mode:GriotteMode;guestBase?:string}){
 const href=(m:GriotteMode)=>guestBase?`${guestBase}/griotte/jeu/${encodeURIComponent(gameId)}?mode=${m}`:griotteGameHref(gameId,m)+(partyId?"&party="+encodeURIComponent(partyId):"");
 return <div className="space-y-3"><GriotteEssentials destinations={{objectif:href("objectif"),materiel:href("materiel")}}/>
 <nav aria-label="Modes Griotte" className="flex flex-wrap gap-2">{(["apprendre","consulter","arbitrer"] as const).map(m=>
  guestBase&&m==="arbitrer"?<span key={m} className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm text-muted-foreground" aria-disabled="true" title="Réservé aux sessions de l’hôte">Arbitrer · réservé à l’hôte</span>:m===mode?<span key={m} aria-current="page" className="inline-flex min-h-11 items-center rounded-lg border border-primary bg-card px-3 font-semibold text-primary">{labels[m].title}</span>:<Link key={m} prefetch={false} href={href(m)} className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 text-sm font-medium">{labels[m].title}</Link>)}</nav></div>;
}
