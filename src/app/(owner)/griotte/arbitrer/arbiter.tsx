"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { griotteGameHref, griotteArbiterHref } from "@/lib/griotte/unified-navigation";
import { browserUUID } from "@/lib/browser-uuid";
import {GriotteModeStrip} from "@/components/rules-guide/griotte-unified-nav";
import { Mascot } from "@/components/shared/mascot";
import { pickRule, pickVersion, type CaseView, type Event, type RuleKey } from "@/lib/griotte/arbiter-engine";
import {isEclipseAtomic} from "@/lib/griotte/eclipse-r47-private-rules";
import {isRootAtomic} from "@/lib/griotte/root-atomic-rules";
import type { Fact } from "@/lib/griotte/arbiter-contract";
import type { PilotGame } from "@/server/griotte-arbiter";
import type {LivePartyView} from "@/lib/griotte/live-identity";
import { startCase, commandCase, readCase } from "./actions";

const button="min-h-11 rounded-xl border bg-card px-4 py-2 text-left font-semibold hover:bg-muted disabled:opacity-50";
const primary="min-h-11 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50";
export function Arbiter({games,party,parties,initialView,initialId,selectedGameId,unified=false}:{games:PilotGame[];selectedGameId?:string;unified?:boolean;party:LivePartyView|null;parties:LivePartyView[];initialView:CaseView|null;initialId:string|null}) {
  const [view,setView]=useState<CaseView|null>(initialView);
  const [selected,setSelected]=useState<RuleKey|null>(initialView?.rule??party?.rule??games.find(g=>g.id===selectedGameId)?.rule??(games.length===1?games[0].rule:null));
  const [atomic,setAtomic]=useState<string|null>(initialView?.ruleVersion??null);
  const [actor,setActor]=useState("1");
  const [eventTurn,setEventTurn]=useState("1");
  const [ordinal,setOrdinal]=useState("1");
  const [dieOrdinal,setDieOrdinal]=useState("1");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [help,setHelp]=useState(false);
  const [number,setNumber]=useState("");
  const [resume,setResume]=useState<string|null>(initialId);
  const linkedCaseId=view?.binding||view?.ruleVersion?view.id:null;
  // No polling load on the NAS. Returning to a tab revalidates the live
  // authority and replaces a stale verdict; write commands also revalidate.
  useEffect(()=>{
    if(!linkedCaseId||busy)return;
    let active=true;
    async function refresh(){
      if(document.visibilityState==="hidden")return;
      try{
        const r=await readCase(linkedCaseId);
        if(!active)return;
        if(r.ok){setView(current=>current?.id===linkedCaseId&&r.view.revision>=current.revision?r.view:current);}
        else{setView(null);setError(r.error);}
      }catch{if(active){setView(null);setError("La situation ne peut plus être vérifiée. Actualise avant de poursuivre.");}}
    }
    const onFocus=()=>{void refresh();};
    window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onFocus);
    return()=>{active=false;window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onFocus);};
  },[linkedCaseId,busy]);
  async function run(task:()=>ReturnType<typeof readCase>) {
    if(busy)return;
    setBusy(true);setError("");setHelp(false);
    try {
      const r=await task();
      if(r.ok){setView(r.view);setSelected(r.view.rule);setAtomic(r.view.ruleVersion??null);setNumber("");setResume(r.view.id);window.history.replaceState(null,"",`?case=${r.view.id}${r.view.binding?`&party=${r.view.binding.partyId}`:""}`);}
      else{setView(null);setError(r.error);}
    }catch{setView(null);setError("Connexion interrompue ; reprends la situation avant de poursuivre.");}
    finally{setBusy(false);}
  }
  const rule=atomic?pickVersion(atomic):selected?pickRule(selected):undefined;
  const game=games.find(g=>g.rule===selected);
  function reset(){
    // Deliberate full load: discard the stale event-list RSC cache and all
    // case-local state before selecting a new physical coordinate.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if(party){window.location.assign(`/griotte/arbitrer?party=${party.id}`);return;}
    setView(null);setResume(null);setAtomic(null);setSelected(games.find(g=>g.id===selectedGameId)?.rule??(games.length===1?games[0].rule:null));setNumber("");setHelp(false);setError("");
    window.history.replaceState(null,"",selectedGameId?griotteArbiterHref(selectedGameId):"/griotte/arbitrer");
  }
  function begin(){
    if(!game||!rule)return;
    let id: string;
    try{ id=resume??browserUUID(); }
    catch{ setError("Impossible de créer une identité sécurisée. Utilise un navigateur compatible.");return; }
    setResume(id);
    // Do not navigate to a guessed case ID before server creation; same physical
    // coordinate may resume an existing case with another ID.
    const binding=party?{partyId:party.id,turn:Number(eventTurn),actorSeat:Number(actor),ordinal:Number(ordinal),dieOrdinal:rule.key==="eclipse"?Number(dieOrdinal):0}:undefined;
    return run(()=>startCase({id,gameId:game.id,edition:rule.edition,...(atomic&&(isRootAtomic(atomic)||isEclipseAtomic(atomic))?{ruleVersion:atomic}:{}),...(binding?{binding}:{})}));
  }
  function send(event:Event){if(view)return run(()=>commandCase({id:view.id,revision:view.revision,event}));}
  function answer(value:Fact){if(view)return send({type:"answer",step:view.state.facts.length,value});}
  const index=view?.state.facts.length??0;
  const q=view&&rule?rule.next(view.state.facts):null;
  const ready=view&&rule&&!q;
  function label(value:Fact,step:number){
    if(value==="unknown")return "Je ne sais pas";
    const question=rule?.next(view?.state.facts.slice(0,step)??[]);
    // Preserve the familiar raw face number for Eclipse breadcrumbs.
    if(rule?.key==="eclipse"&&!isEclipseAtomic(rule.version)&&step===1)return String(value);
    return question?.input.type==="choices"?question.input.choices.find(c=>c.value===value)?.label??String(value):String(value);
  }
  const validPositive=(s:string)=>/^\d{1,4}$/.test(s)&&Number(s)>=1&&Number(s)<=1000;
  const validCoordinate=!party||(validPositive(eventTurn)&&validPositive(ordinal)&&Number(actor)>=1&&Number(actor)<=party.roster.length&&(rule?.key!=="eclipse"||validPositive(dieOrdinal)));
  const numberField=(label:string,value:string,set:(v:string)=>void)=><label className="space-y-1"><span className="block text-sm">{label}</span><input aria-label={label} inputMode="numeric" disabled={busy} value={value} onChange={e=>set(e.target.value)} className="h-11 w-full rounded-lg border px-3"/></label>;
  const hubHref=unified&&game?griotteGameHref(game.id)+(party?`?party=${encodeURIComponent(party.id)}`:""):"/griotte";
  return <div className={unified?"mx-auto w-full max-w-5xl min-w-0 space-y-4 py-4":"mx-auto max-w-[760px] space-y-5 py-4"}>
    <Link href={hubHref} prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">← Griotte{unified&&game?` · ${game.name}`:""}</Link>
    <header className="flex items-center justify-between gap-3"><div><p className="text-sm font-bold uppercase tracking-wide text-primary">Pilote{rule?` · ${rule.name}`:" Griotte"}</p><h1 className="font-heading text-2xl sm:text-3xl font-bold">Arbitrer une situation</h1><p className="mt-1 text-muted-foreground">Une situation observée, une réponse justifiée.</p></div><Mascot state="chercher" size={64}/></header>
    {unified&&game&&<GriotteModeStrip gameId={game.id} partyId={party?.id} mode="arbitrer"/>}
    {party&&<Link href={`/parties/en-cours?jeu=${encodeURIComponent(party.gameId)}&reprendre=1`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">← Reprendre la partie</Link>}
    {error&&<p role="alert" className="rounded-xl border p-3 text-destructive">{error}</p>}
    {!view?<section className="space-y-4 rounded-xl border bg-card p-5">
      {!party&&parties.length>0&&<div className="space-y-2"><h2 className="font-heading text-lg">Parties liées en cours</h2>{parties.map(p=><Link className={button+" block"} key={p.id} href={`/griotte/arbitrer?party=${p.id}`}>{p.gameName} · {p.roster.length} joueurs</Link>)}</div>}
      {party&&<div className="space-y-3"><h2 className="font-heading text-lg">Partie liée : {party.gameName}</h2><p className="text-sm">{party.roster.join(" · ")}</p>
        {party.events.length>0&&<div className="space-y-2"><h3 className="font-heading">Événements déjà identifiés</h3>{party.events.map(e=><Link key={e.caseId} href={`?case=${e.caseId}&party=${party.id}`} className={button+" block"}>Tour {e.turn} · {party.roster[e.actorSeat-1]} · événement {e.ordinal}{e.ruleVersion?` · ${pickVersion(e.ruleVersion)?.question??"Root"}`:null}{e.dieOrdinal?` · dé ${e.dieOrdinal}`:""} · {e.resolved?"Clôturé":"Reprendre"}</Link>)}</div>}
        <p className="text-sm">Identifie l’événement observé. Réutilise les mêmes numéros pour le corriger : ne crée pas un nouveau numéro pour le même dé ou la même action.</p>
        <div className="grid gap-3 sm:grid-cols-2">{numberField("Tour ou manche",eventTurn,setEventTurn)}<label className="space-y-1"><span className="block text-sm">Joueur acteur</span><select aria-label="Joueur acteur" disabled={busy} value={actor} onChange={e=>setActor(e.target.value)} className="h-11 w-full rounded-lg border px-3">{party.roster.map((n,i)=><option key={i} value={i+1}>{n}</option>)}</select></label>{numberField("Numéro de l’action ou fenêtre de tir",ordinal,setOrdinal)}{rule?.key==="eclipse"&&numberField("Numéro du dé dans cette fenêtre",dieOrdinal,setDieOrdinal)}</div>
      </div>}
      {!party&&<p className="text-sm text-muted-foreground">{unified?"Vérification indépendante : aucun événement de partie enregistré.":"Essai hors partie : aucune identité d’événement réel, aucun enregistrement au journal."}</p>}
      {unified&&party?.rule==="eclipse"&&game?.atomicVersions?.length&&<Link prefetch={false} href={griotteArbiterHref(game.id)} className={button+" block"}>Autres vérifications Éclipse · indépendantes de la partie</Link>}
      {!game||!rule?<><h2 className="font-heading text-xl">Quel jeu ?</h2>{games.length===0?<p>Aucun jeu et guide compatible n’est disponible dans cette ludothèque.</p>:<div className="grid gap-2">{games.map(g=><button key={g.id} className={button} disabled={busy} onClick={()=>{setSelected(g.rule);setAtomic(null);setResume(null);}}>{g.name}</button>)}</div>}</>:<>
      {game.atomicVersions&&(!party||game.rule!=="eclipse")&&<div className="grid gap-2"><h3 className="font-heading">Situation à vérifier</h3><button className={button} aria-pressed={!atomic} disabled={busy} onClick={()=>{setAtomic(null);setResume(null);}}>{game.rule==="eclipse"?"Toucher avec un dé":"Coalition du Vagabond"}</button>{game.atomicVersions.map(v=><button key={v} className={button} aria-pressed={atomic===v} disabled={busy} onClick={()=>{setAtomic(v);setResume(null);}}>{pickVersion(v)?.question}</button>)}</div>}
      <h2 className="font-heading text-xl">{rule.question}</h2><p>{rule.description}</p><p className="text-sm text-muted-foreground">Édition : {rule.editionLabel}</p>
      {resume&&<button className={button} disabled={busy} onClick={()=>run(()=>readCase(resume))}>Reprendre la situation</button>}
      <button className={primary} disabled={busy||!validCoordinate} onClick={begin}>Commencer · édition confirmée</button>
      {!party&&!selectedGameId&&games.length>1&&<button className={button} disabled={busy} onClick={reset}>Choisir un autre jeu</button>}</>}
    </section>:rule&&<>
      {view.binding&&<aside className="rounded-xl border bg-card p-3 text-sm"><strong>Partie liée · Tour {view.binding.turn} · {view.binding.actor} · événement {view.binding.ordinal}{view.binding.dieOrdinal?` · dé ${view.binding.dieOrdinal}`:""}</strong>{rule.key==="root"&&!isRootAtomic(rule.version)&&<p className="mt-1">{view.binding.orientedRoster.map((name,i)=>`Joueur ${i+1} : ${name}`).join(" · ")}</p>}</aside>}
      {index>0&&<div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{index} observation{index>1?"s":""} · Défile pour revenir à une réponse</p>
        {unified?<details open={!!ready||undefined} className="rounded-xl border bg-card p-3"><summary className="min-h-11 cursor-pointer py-2 font-semibold">{index} observation{index>1?"s":""} · Revenir sur une réponse</summary><p className="mb-2 text-xs text-muted-foreground">Les réponses qui suivent seront retirées.</p><nav aria-label="Parcours" className="grid gap-2 sm:grid-cols-2">{view.state.facts.map((fact,i)=>
          <button key={i} className={button+" min-w-0 break-words"} disabled={busy||view.state.phase==="resolved"} onClick={()=>send({type:"rewind",step:i})}><span className="block text-xs text-muted-foreground">{i+1} · {rule.next(view.state.facts.slice(0,i))?.title??"Observation"}</span>{label(fact,i)}</button>)}</nav></details>:        <nav aria-label="Parcours" className="flex max-w-full gap-2 overflow-x-auto pb-2 text-sm">{view.state.facts.map((fact,i)=>
          <button key={i} className={button+" shrink-0 whitespace-nowrap"} disabled={busy||view.state.phase==="resolved"} onClick={()=>send({type:"rewind",step:i})}>{rule.next(view.state.facts.slice(0,i))?.title??"Observation"} : {label(fact,i)}</button>)}</nav>}
      </div>}
      <section className="space-y-4 rounded-xl border bg-card p-5">
      {view.state.phase==="resolved"?<><h2 className="font-heading text-xl">{rule.closedTitle}</h2><p>{view.result.message}</p><button className={button} onClick={reset}>Nouvelle situation</button></>:
      view.state.phase==="confirmed"?<><h2 className="font-heading text-xl" role="status">{view.result.status==="verdict"&&!view.proof?"La preuve de cette réponse n’est plus confirmée.":view.result.message}</h2>
      {view.result.status==="verdict"&&view.proof&&<><p className="text-lg font-bold">{view.result.calculation}</p><p className="text-sm text-muted-foreground">{view.result.source.edition}, p. {view.result.source.pages} · {view.result.source.sections}</p>
      <button className={primary} disabled={busy} onClick={()=>send({type:"resolve"})}>{rule.closeLabel}</button></>}
      {isRootAtomic(rule.version)&&view.result.status!=="verdict"&&<button className={button} disabled={busy} onClick={()=>send({type:"resolve"})}>Clôturer sans verdict</button>}
      <p className="text-sm text-muted-foreground">Les réponses ci-dessus peuvent être corrigées avant clôture. Aucune action du jeu n’est effectuée automatiquement.</p></>:
      ready?<><h2 className="font-heading text-xl">Confirme les observations</h2><p>Vérifie les réponses affichées dans le fil d’Ariane. Une correction retire les réponses suivantes.</p><button className={primary} disabled={busy} onClick={()=>send({type:"confirm"})}>Confirmer et obtenir la réponse</button></>:
      q&&<><h2 className="font-heading text-xl">{q.title}</h2><p>{q.prompt??q.help}</p>
      <div className="flex flex-wrap gap-2">{view.binding&&rule.key==="root"&&!isRootAtomic(rule.version)&&index===0?<button className={button} disabled={busy} onClick={()=>answer(view.binding!.roster.length)}>{view.binding.roster.length} joueurs confirmés</button>:q.input.type==="choices"?q.input.choices.map(c=><button key={String(c.value)} className={button} disabled={busy} onClick={()=>answer(c.value)}>{c.label}</button>):<form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();if(q.input.type==="integer"&&/^\d{1,4}$/.test(number)&&Number(number)>=q.input.min&&Number(number)<=q.input.max)void answer(Number(number));}}><label className="space-y-1"><span className="block text-sm">{q.input.label}</span><input aria-label={q.input.label} disabled={busy} value={number} onChange={e=>setNumber(e.target.value)} inputMode="numeric" className="h-11 w-24 rounded-lg border px-3" /></label><button className={primary} disabled={busy||!/^\d{1,4}$/.test(number)||Number(number)<q.input.min||Number(number)>q.input.max}>Valider</button></form>}
      <button className={button} disabled={busy} onClick={()=>setHelp(v=>!v)}>Je ne sais pas</button></div>
      {help&&<aside className="space-y-2 rounded-lg bg-muted p-3"><p>{q.help}</p><button className={button} disabled={busy} onClick={()=>answer("unknown")}>Je ne peux pas le confirmer</button></aside>}</>}
      </section>
      {view.state.phase==="draft"&&index>0&&<button className={button} disabled={busy} onClick={()=>send({type:"rewind",step:index-1})}>← Revenir à la question précédente</button>}
      {view.state.phase!=="resolved"&&<button className={button} disabled={busy} onClick={()=>run(()=>readCase(view.id))}>Actualiser la situation</button>}
      {view.state.phase!=="resolved"&&<button className={button} disabled={busy} onClick={reset}>Quitter cette situation</button>}
    </>}
    {busy&&<p role="status">Vérification en cours…</p>}
  </div>;
}
