"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowLeft,BookOpen,ChevronRight,Search,ShieldCheck} from "lucide-react";
import {Button} from "@/components/ui/button";

type Mode="standard"|"heros-savoirs"|"campagne";
type Summary={session:string;gameId:string;mode:Mode;players:2|3|4;act:1|2|3;phase:"setup"|"play"|"between";revision:number;componentObservation?:true;cardObservation?:true};
type ListEntry=Summary & {createdAt:string};
const sessionDate=(iso:string)=>new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"medium"}).format(new Date(iso));
type Article={id:string;title:string;paragraphs:string[];scopeNote?:string;proof:{sourceId:"livret-base"|"livret-campagne";pages:number[];section:string}[]};
type Command="begin-play"|"finish-act"|"start-next-act"|"close";
const modeText:Record<Mode,{name:string;description:string}>={
 standard:{name:"Jeu de base",description:"Règles du jeu de base vérifiées."},
 "heros-savoirs":{name:"Héros & Savoirs",description:"Règles générales selon les fiches vérifiées. Pouvoirs des cartes encore en cours de qualification."},
 campagne:{name:"Les Confins Dévastés",description:"Premières règles de préparation vérifiées. La suite est encore en cours de qualification."}
};
const phaseText={setup:"Mise en place",play:"En jeu",between:"Entre les actes"};
const sourceText={"livret-base":"Livret de base VF","livret-campagne":"Livret de campagne VF"};
const commandText:Record<Command,{button:string;confirm:string}>={
 "begin-play":{button:"Commencer l’acte",confirm:"La mise en place de cet acte est terminée à table."},
 "finish-act":{button:"Terminer l’acte",confirm:"Cet acte est réellement terminé à table."},
 "start-next-act":{button:"Préparer l’acte suivant",confirm:"Nous avons terminé les opérations de fin d’acte et passons à l’acte suivant."},
 close:{button:"Clore la session",confirm:"Je veux clore définitivement cette session de consultation."}
};
const endpoint="/api/griotte/sessions";
const linkFor=(id:string)=>endpoint+"/"+encodeURIComponent(id);
const request=(url:string,signal:AbortSignal,body?:unknown)=>fetch(url,{method:body===undefined?"GET":"POST",headers:body===undefined?undefined:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"same-origin",signal});
export function SafeGriotteOwner({gameId,modes,learningAvailable=false}:{gameId:string;modes:Mode[];learningAvailable?:boolean}){
 const [mode,setMode]=useState<Mode>(modes[0]),[players,setPlayers]=useState<2|3|4>(3);
 const [sessions,setSessions]=useState<ListEntry[]>([]),[active,setActive]=useState<Summary|null>(null);
 const [nextCursor,setNextCursor]=useState<string|null>(null);
 const [articles,setArticles]=useState<Article[]>([]),[opened,setOpened]=useState<string|null>(null);
 const [query,setQuery]=useState(""),[searched,setSearched]=useState(""),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const [pending,setPending]=useState<Command|null>(null),[selectedId,setSelectedId]=useState<string|null>(null);
 const [componentLabel,setComponentLabel]=useState(""),[componentConfirmed,setComponentConfirmed]=useState(false);
 const selected=useRef<string|null>(null),generation=useRef(0),controller=useRef<AbortController|null>(null),heading=useRef<HTMLHeadingElement>(null);
 function begin(){
  controller.current?.abort();const c=new AbortController();controller.current=c;
  const token=++generation.current;setBusy(true);setError("");setArticles([]);setOpened(null);setPending(null);setSearched("");setComponentLabel("");setComponentConfirmed(false);
  return {signal:c.signal,valid:()=>token===generation.current&&!c.signal.aborted};
 }
 type Job=ReturnType<typeof begin>;
 const fail=(job:Job,message:string)=>{if(job.valid()){setError(message);setBusy(false);}};
 async function menu(){
  selected.current=null;setSelectedId(null);const job=begin();setActive(null);setSessions([]);setNextCursor(null);setQuery("");
  try{
   const r=await request(endpoint+"?gameId="+encodeURIComponent(gameId),job.signal);if(!r.ok)throw Error();
   const data=await r.json();if(job.valid()){setSessions(data.sessions);setNextCursor(data.nextCursor??null);setBusy(false);}
  }catch{fail(job,"Les sessions ne sont pas disponibles. Vérifie ta connexion puis réessaie.");}
 }
 async function more(){
  if(!nextCursor||selected.current)return;
  const cursor=nextCursor,job=begin();
  try{
   const r=await request(endpoint+"?"+new URLSearchParams({gameId,cursor}),job.signal);if(!r.ok)throw Error();
   const data=await r.json() as {sessions:ListEntry[];nextCursor?:string};
   if(job.valid()){setSessions(previous=>[...new Map([...previous,...data.sessions].map(s=>[s.session,s])).values()]);setNextCursor(data.nextCursor??null);setBusy(false);}
  }catch{fail(job,"Les sessions précédentes ne sont pas disponibles. Recharge le menu ou réessaie.");}
 }
 async function load(id:string,search="",job=begin()){
  selected.current=id;setSelectedId(id);setActive(null);setQuery(search);
  try{
   const r=await request(linkFor(id),job.signal);if(!r.ok)throw Error();
   const {session:s}=await r.json() as {session:Summary};
   if(!job.valid())return;
   if(s.gameId!==gameId||s.session!==id)throw Error();
   const body=search.trim()?{session:id,revision:s.revision,surface:"search",query:search.trim()}:{session:id,revision:s.revision,surface:"guide"};
   const result=await request("/api/griotte/projection",job.signal,body);
   if(!result.ok)throw Error();
   const data=await result.json();
   if(!job.valid())return;
   setActive(s);setArticles(data.articles);setSearched(search.trim());setBusy(false);
  }catch{fail(job,"La session n’est plus disponible ou a changé. Recharge-la pour vérifier les règles actuelles.");}
 }
 async function create(){
  selected.current=null;setSelectedId(null);const job=begin();
  try{
   const r=await request(endpoint,job.signal,{gameId,mode,players});if(!r.ok)throw Error();
   const data=await r.json();if(job.valid())await load(data.session,"",job);
  }catch{fail(job,"Impossible de créer la session. Réessaie depuis le menu.");}
 }
 async function transition(kind:Command){
  if(!active)return;const s=active,job=begin();setActive(null);
  try{
   const r=await request(linkFor(s.session)+"/transition",job.signal,{kind,revision:s.revision,confirmation:"observed-at-table"});
   if(!job.valid())return;
   if(r.status===409){await load(s.session,"",job);if(job.valid())setError("La session avait changé. Son état a été rechargé ; vérifie l’étape actuelle.");return;}
   if(!r.ok)throw Error();
   if(kind==="close"){await menu();return;}
   await load(s.session,"",job);
  }catch{fail(job,"La transition n’a pas pu être confirmée. Recharge la session avant de continuer.");}
 }
 async function observeComponent(kind:"confirm-component"|"revoke-component"|"confirm-card"|"revoke-card"){
  if(!(active?.componentObservation||active?.cardObservation)||!componentLabel.trim()||!componentConfirmed)return;
  const s=active,label=componentLabel,job=begin();setActive(null);
  try{
   const r=await request(linkFor(s.session)+(s.cardObservation?"/card":"/component"),job.signal,{kind,revision:s.revision,confirmation:"observed-at-table",label});
   if(!job.valid())return;
   if(!r.ok){await load(s.session,"",job);if(job.valid())setError(r.status===409?"La session avait changé. Son état a été rechargé ; vérifie l’étape actuelle.":"La confirmation n’a pas pu être enregistrée dans cette situation.");return;}
   await load(s.session,"",job);
  }catch{fail(job,"La confirmation est indisponible. Recharge la session avant de continuer.");}
 }
 // No local persistence. On tab visibility/return, discard the previous
 // projection and re-read signed state. A late HTTP response never restores it.
 const refresh=useRef<()=>void>(()=>{});
 useEffect(()=>{refresh.current=()=>{const id=selected.current;if(id)void load(id);else void menu();};});
 useEffect(()=>{
  refresh.current();
  const hide=()=>{controller.current?.abort();generation.current++;setActive(null);setSessions([]);setNextCursor(null);setArticles([]);setOpened(null);setPending(null);setComponentLabel("");setComponentConfirmed(false);setBusy(true);};
  const visible=()=>{if(document.visibilityState==="hidden")hide();else refresh.current();};
  const pageShow=(evt:PageTransitionEvent)=>{if(evt.persisted)refresh.current();};
  const offline=()=>{hide();setError("Connexion indisponible. Les règles ne sont pas conservées hors ligne.");setBusy(false);};
  const online=()=>{if(document.visibilityState==="visible")refresh.current();};
  window.addEventListener("offline",offline);window.addEventListener("online",online);window.addEventListener("pagehide",hide);window.addEventListener("pageshow",pageShow);document.addEventListener("visibilitychange",visible);
  return ()=>{controller.current?.abort();window.removeEventListener("offline",offline);window.removeEventListener("online",online);window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",pageShow);document.removeEventListener("visibilitychange",visible);};
 },[]);
 useEffect(()=>{if(active)heading.current?.focus({preventScroll:true});},[active]);
 const command=active?.mode==="campagne"?(active.phase==="setup"?"begin-play":active.phase==="play"?"finish-act":active.act<3?"start-next-act":null):null;
 return <main className="mx-auto w-full max-w-5xl min-w-0 px-1 py-2 sm:px-6 sm:py-7 space-y-3 sm:space-y-5">
  <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
   <Link href={`/library/${gameId}?onglet=regles`} prefetch={false} className="inline-flex min-h-11 items-center gap-1 font-semibold hover:underline"><ArrowLeft className="size-4" aria-hidden/> Arcs</Link>
   <ChevronRight className="size-4" aria-hidden/>
   {active||selectedId?<><button onClick={()=>void menu()} className="min-h-11 px-1 font-semibold hover:underline">Griotte</button><ChevronRight className="size-4" aria-hidden/><span aria-current="page">{active?modeText[active.mode].name:"Session"}</span></>:<span aria-current="page">Griotte</span>}
  </nav>
  <header className="rounded-2xl border border-border bg-card p-3 sm:p-6">
   <div className="flex items-center gap-2 text-sm font-semibold text-primary"><ShieldCheck className="size-4" aria-hidden/> Consultation protégée</div>
   <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl" tabIndex={-1} ref={heading}>{active?modeText[active.mode].name:"Arcs avec Griotte"}</h1>
   <p className="mt-1 text-sm text-muted-foreground">{active?modeText[active.mode].description:"Choisis ton mode de jeu ou reprends une session. Seules les règles vérifiées pour cette situation sont affichées."}</p>
  </header>
  {error&&<div role="alert" className="rounded-lg border border-border bg-card p-3 text-sm">{error}</div>}
  {busy&&<p role="status" className="rounded-lg border border-border bg-card p-4">Vérification des règles…</p>}
  {!busy&&!active&&selectedId&&<div className="flex flex-wrap gap-2"><Button onClick={()=>void load(selected.current!)}>Recharger la session</Button><Button variant="outline" onClick={()=>void menu()}>Retour au menu</Button></div>}
  {!busy&&!active&&!selectedId&&<>
   {learningAvailable&&<Link href={`/library/${gameId}/guide/decouvrir`} prefetch={false} className="flex items-center gap-2 min-h-11 rounded-xl border border-border bg-card p-3 font-semibold"><BookOpen aria-hidden className="size-5 text-primary"/> Apprendre le jeu de base <ChevronRight className="ml-auto size-5" aria-hidden/></Link>}
   <section aria-labelledby="create-session" className="rounded-2xl border border-border bg-card p-3 sm:p-6 space-y-3 sm:space-y-4">
    <h2 id="create-session" className="font-heading text-xl font-bold">Nouvelle consultation</h2>
    <fieldset className="space-y-2"><legend className="font-semibold text-sm mb-2">Mode de jeu</legend>
     <div className="grid gap-2 sm:grid-cols-3">{modes.map(m=><label key={m} className={`flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border p-2.5 sm:p-3 ${mode===m?"border-primary bg-primary/5":"border-border"}`}><input name="mode" type="radio" checked={mode===m} onChange={()=>setMode(m)} className="mt-1 size-4 shrink-0 accent-primary"/><span className="min-w-0"><span className="block font-semibold">{modeText[m].name}</span><span className="block text-xs text-muted-foreground mt-1">{modeText[m].description}</span></span></label>)}</div>
    </fieldset>
    <fieldset><legend className="font-semibold text-sm mb-2">Nombre de joueurs</legend><div className="grid grid-cols-3 gap-2 max-w-xs">{([2,3,4] as const).map(n=><label key={n} className={`flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-lg border font-semibold ${players===n?"border-primary bg-primary/5":"border-border"}`}><input name="players" type="radio" checked={players===n} onChange={()=>setPlayers(n)} className="accent-primary"/>{n}</label>)}</div></fieldset>
    <Button size="lg" className="w-full sm:w-auto" disabled={!!error} onClick={()=>void create()}>Démarrer la consultation</Button>
    {error&&<Button variant="outline" onClick={()=>void menu()}>Recharger le menu</Button>}
   </section>
   <section aria-labelledby="resume-session" className="space-y-2"><h2 id="resume-session" className="font-heading text-xl font-bold">Reprendre une session</h2>
    {!sessions.length?<p className="text-sm text-muted-foreground">Aucune session récente disponible.</p>:<div className="grid gap-2 sm:grid-cols-2">{sessions.map(s=><button key={s.session} onClick={()=>void load(s.session)} className="min-h-16 rounded-xl border border-border bg-card p-3 flex items-center justify-between gap-2 text-left"><span className="min-w-0"><span className="block font-semibold">{modeText[s.mode].name}</span><span className="block text-sm text-muted-foreground">{s.players} joueurs · {s.mode==="campagne"?`Acte ${s.act} · ${phaseText[s.phase]}`:"Consultation"} · Rév. {s.revision}</span><time dateTime={s.createdAt} className="block text-xs text-muted-foreground mt-1">Créée le {sessionDate(s.createdAt)} · réf. {s.session.slice(0,8)}</time></span><ChevronRight className="size-5 shrink-0" aria-hidden/></button>)}</div>}
    {nextCursor&&<Button variant="outline" className="w-full sm:w-auto" onClick={()=>void more()}>Voir les consultations précédentes</Button>}
    <p className="text-xs text-muted-foreground">Après une mise à jour des règles, une ancienne consultation peut devenir indisponible. Tu peux en créer une nouvelle sans effacer l’ancienne.</p>
   </section>
  </>}
  {!busy&&active&&<>
   <section aria-label="État de la session" className="rounded-2xl border border-border bg-card p-4 space-y-3">
    <div className="flex flex-wrap gap-2 items-center"><span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold">{active.players} joueurs</span>{active.mode==="campagne"&&<span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold">Acte {active.act} · {phaseText[active.phase]}</span>}<span className="text-xs text-muted-foreground">Rév. {active.revision}</span></div>
    <div className="flex flex-wrap gap-2">{command&&<Button onClick={()=>setPending(command)}>{commandText[command].button}</Button>}<Button variant="outline" onClick={()=>void menu()}>Retour au menu</Button><Button variant="ghost" onClick={()=>setPending("close")}>Clore la session</Button></div>
    {pending&&<div role="group" aria-label="Confirmer la transition" className="rounded-lg border border-primary/40 p-3 space-y-2"><p className="font-semibold text-sm">{commandText[pending].confirm}</p><div className="flex flex-wrap gap-2"><Button onClick={()=>void transition(pending)}>Je confirme</Button><Button variant="outline" onClick={()=>setPending(null)}>Annuler</Button></div></div>}
   </section>
   {(active.componentObservation||active.cardObservation)&&<section aria-label={active.cardObservation?"Carte observée":"Composant observé"} className="rounded-2xl border border-border bg-card p-4 space-y-3">
    <h2 className="font-heading font-bold text-lg">{active.cardObservation?"Une carte est visible ?":"Un composant est apparu ?"}</h2><p className="text-sm text-muted-foreground">Saisis son nom uniquement s’il est déjà visible à table. Griotte ne propose aucun nom à l’avance.</p>
    <div><label htmlFor="observed-component" className="block text-sm font-semibold mb-1">{active.cardObservation?"Nom de la carte":"Nom du composant"}</label><input id="observed-component" value={componentLabel} autoComplete="off" maxLength={100} onChange={e=>{setComponentLabel(e.target.value);setComponentConfirmed(false);}} className="w-full min-h-11 rounded-lg border border-border bg-card px-3"/></div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={componentConfirmed} onChange={e=>setComponentConfirmed(e.target.checked)} className="mt-1 accent-primary"/>{active.cardObservation?"Je confirme avoir vérifié cette carte à table.":"Je confirme avoir vérifié ce composant à table."}</label>
    <div className="flex flex-wrap gap-2"><Button disabled={!componentConfirmed||!componentLabel.trim()} onClick={()=>void observeComponent(active.cardObservation?"confirm-card":"confirm-component")}>{active.cardObservation?"Confirmer la carte":"Confirmer le composant"}</Button><Button variant="outline" disabled={!componentConfirmed||!componentLabel.trim()} onClick={()=>void observeComponent(active.cardObservation?"revoke-card":"revoke-component")}>Retirer la confirmation</Button></div>
   </section>}
   <form onSubmit={e=>{e.preventDefault();void load(active.session,query);}} className="flex flex-wrap items-end gap-2"><div className="min-w-0 flex-1"><label htmlFor="rule-search" className="block mb-1 text-sm font-semibold">Rechercher une règle</label><input id="rule-search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} className="w-full min-h-11 rounded-lg border border-border bg-card px-3" placeholder="Un mot ou une expression" /></div><Button type="submit" className="min-h-11"><Search aria-hidden className="size-4"/> Rechercher</Button>{searched&&<Button variant="outline" onClick={()=>void load(active.session)}>Effacer</Button>}</form>
   <section aria-labelledby="valid-rules" className="space-y-3">
    <h2 id="valid-rules" className="font-heading text-xl font-bold">{searched?"Résultats de recherche":"Règles vérifiées"}</h2>
    {!articles.length?<div role="status" className="rounded-xl border border-border bg-card p-4 text-sm">{searched?"Aucune règle vérifiée ne correspond à cette recherche.":"Les règles de cette étape ne sont pas encore qualifiées. Griotte ne proposera pas de réponse approximative."}</div>:articles.map(a=><article key={a.id} className="rounded-xl border border-border bg-card"><h3><button aria-expanded={opened===a.id} aria-controls={"article-"+a.id} onClick={()=>setOpened(opened===a.id?null:a.id)} className="w-full min-h-12 flex items-center justify-between gap-2 p-4 font-semibold text-left"><span className="flex min-w-0 items-center gap-2"><BookOpen className="size-4 text-primary shrink-0" aria-hidden/>{a.title}</span><ChevronRight className={`size-4 shrink-0 ${opened===a.id?"rotate-90":""}`} aria-hidden/></button></h3><div id={"article-"+a.id} hidden={opened!==a.id} className="px-4 pb-4 space-y-3 text-sm leading-relaxed">{opened===a.id&&<>{a.scopeNote&&<p className="rounded-lg border border-border bg-muted/40 p-3 text-sm font-medium">{a.scopeNote}</p>}{a.paragraphs.map((t,i)=><p key={i}>{t}</p>)}<details className="rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Sources vérifiées</summary><ul className="mt-2 space-y-1 text-xs text-muted-foreground">{[...new Map(a.proof.map(p=>[JSON.stringify(p),p])).values()].map((p,i)=><li key={i}>{sourceText[p.sourceId]} · p. {p.pages.join(", ")} · {p.section}</li>)}</ul></details></>}</div></article>)}
   </section>
  </>}
 </main>;
}
