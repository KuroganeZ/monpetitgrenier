"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Search,BookOpen,AlertTriangle} from "lucide-react";
import type {ReferenceContext,ReferenceItem,ReferenceResult,ReferenceRow} from "@/lib/griotte/eclipse-reference-contract";
const field="w-full min-h-11 rounded-lg border bg-background px-3 text-sm text-foreground";
const button="min-h-11 rounded-lg border bg-card px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary";
async function request(body:unknown):Promise<ReferenceResult>{
 const r=await fetch("/api/griotte/eclipse-reference",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 return r.json();
}
export function EclipseReference({initialQuery=""}:{initialQuery?:string}={}){
 const [players,setPlayers]=useState("");
 const [module,setModule]=useState("");
 const [profile,setProfile]=useState("");
 const [query,setQuery]=useState(initialQuery);
 const [category,setCategory]=useState("");
 const [items,setItems]=useState<ReferenceItem[]>([]);
 const [revision,setRevision]=useState("");
 const [article,setArticle]=useState<{title:string;rows:ReferenceRow[]}|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [online,setOnline]=useState(true);
 const [contextExpanded,setContextExpanded]=useState(false);
 const current=useRef(0);
 const detail=useRef<HTMLHeadingElement>(null);
 const returnFocus=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{
  function disconnected(){current.current++;setOnline(false);setItems([]);setRevision("");setArticle(null);setBusy(false);setError("Connexion interrompue. Le contenu doit être revérifié en ligne.");}
  function connected(){setError("");setOnline(true);setBusy(true);}
  if(!navigator.onLine)disconnected();
  window.addEventListener("offline",disconnected);window.addEventListener("online",connected);
  return ()=>{window.removeEventListener("offline",disconnected);window.removeEventListener("online",connected);};
 },[]);
 const valid=players!==""&&module!==""&&profile!=="";
 function reset(){current.current++;setItems([]);setRevision("");setArticle(null);setError("");setBusy(true);}
 const context=():ReferenceContext=>({players:Number(players),module:module as ReferenceContext["module"],profile:profile as ReferenceContext["profile"]});
 useEffect(()=>{
  const n=++current.current;let cancelled=false;
  if(!valid||!online)return;
  const timer=setTimeout(async()=>{
   try{
    const r=await request({op:"catalogue",context:{players:Number(players),module,profile},query});
    if(cancelled||current.current!==n)return;
    if(r.status!=="catalogue"){setError("La source ou la version n’est pas vérifiable. Aucun contenu n’est affiché.");return;}
    setItems(r.items);setRevision(r.revision);
   }catch{if(!cancelled&&current.current===n)setError("Connexion interrompue. Réessaie en modifiant la recherche.");}
   finally{if(!cancelled&&current.current===n)setBusy(false);}
  },query?250:0);
  return ()=>{cancelled=true;clearTimeout(timer);};
 },[players,module,profile,query,valid,online]);
 async function open(id:string,element:HTMLButtonElement){
  const n=++current.current;setBusy(true);setError("");setArticle(null);returnFocus.current=element;
  try{
   const r=await request({op:"article",context:context(),revision,id});
   if(current.current!==n)return;
   if(r.status!=="article"){setItems([]);setRevision("");setError("Le contexte ou la source a changé. Modifie un filtre pour reprendre.");return;}
   setContextExpanded(false);setArticle({title:r.title,rows:r.rows});requestAnimationFrame(()=>detail.current?.focus());
  }catch{if(current.current===n){setItems([]);setRevision("");setError("Connexion interrompue. Aucun contenu restauré.");}}finally{if(current.current===n)setBusy(false);}
 }
 function back(){current.current++;setContextExpanded(false);setArticle(null);setBusy(false);requestAnimationFrame(()=>returnFocus.current?.focus());}
 return <div className="mx-auto max-w-5xl space-y-5 py-5">
  <Link href="/griotte" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground"><ArrowLeft size={17}/> Griotte</Link>
  <header className={article?"hidden":"space-y-2"}><p className="text-xs font-semibold uppercase tracking-widest text-primary">Référence documentaire · Éclipse</p><h1 className="text-title">Consulter les règles</h1><p className="max-w-[65ch] text-sm text-muted-foreground">Les règles, pièces et technologies issues des livrets vérifiés. Les usages à confirmer sont signalés. Une référence ne vaut pas un verdict sur la situation de table.</p><Link href="/griotte/arbitrer" prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold">Arbitrer une situation →</Link></header>
  <section aria-label="Contexte de partie" className="rounded-xl border bg-card p-3">
   {article&&<button className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-medium" aria-expanded={contextExpanded} onClick={()=>setContextExpanded(v=>!v)}><span>{players} joueurs · {module==="base"?"Jeu de base":"Portails"} · {profile==="terriens"?"Terriens":"Autres peuples / mixte"}</span><span className="text-primary">{contextExpanded?"Fermer":"Modifier"}</span></button>}
   <div className={article&&!contextExpanded?"hidden":"space-y-2"}>
   <h2 className="mb-3 text-sm font-semibold">Ta partie</h2>
   <div className="grid gap-3 sm:grid-cols-3">
    <label className="space-y-1 text-sm"><span>Nombre de joueurs</span><select aria-label="Nombre de joueurs" className={field} value={players} onChange={e=>{reset();setPlayers(e.target.value)}}><option value="">Choisir</option>{[2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>Module</span><select aria-label="Module" className={field} value={module} onChange={e=>{reset();setModule(e.target.value)}}><option value="">Choisir</option><option value="base">Jeu de base</option><option value="portails">Portails dimensionnels</option></select></label>
    <label className="space-y-1 text-sm"><span>Périmètre des fiches</span><select aria-label="Périmètre des fiches" className={field} value={profile} onChange={e=>{reset();setProfile(e.target.value)}}><option value="">Choisir</option><option value="terriens">Terriens</option><option value="other">Autres peuples / mixte</option></select></label>
   </div>
   <p className="mt-3 text-xs text-muted-foreground">Les règles générales, les exceptions de peuple et le module Portails sont distingués. Les exemples propres aux Terriens ne sont pas transposés aux autres peuples.</p>
   </div>
  </section>
  {valid&&<>
   <div className={article?"hidden":"space-y-3"}>
    <label className="relative block"><Search className="absolute left-3 top-3 text-muted-foreground" size={18}/><span className="sr-only">Rechercher une règle, pièce ou technologie</span><input className={field+" pl-10"} value={query} onChange={e=>{reset();setQuery(e.target.value)}} maxLength={120} placeholder="Rechercher une règle, pièce, technologie…"/></label>
    <div className="flex flex-wrap gap-2" aria-label="Filtrer par catégorie">{["","Règles","Peuples","Technologies","Pièces","Découvertes","Portails","Repères"].map(c=><button key={c} className={button+(category===c?" border-primary text-primary":"")} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c||"Tout"}</button>)}</div>
    <p className="text-sm text-muted-foreground" role="status">{busy?"Vérification…":items.filter(i=>!category||i.category===category).length+" résultats"}</p>
    <div className="grid gap-2 sm:grid-cols-2">{items.filter(i=>!category||i.category===category).map(i=><button key={i.id} disabled={busy||!revision} onClick={e=>open(i.id,e.currentTarget)} className="flex min-h-16 w-full items-center gap-3 rounded-xl border bg-card p-3 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
     <BookOpen size={18} className="shrink-0 text-muted-foreground"/><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{i.title}</span><span className="text-xs text-muted-foreground">{i.category}{i.count>1?" · "+i.count+" repères":""}{i.reserved?" · À vérifier":""}</span></span><span aria-hidden="true">›</span></button>)}</div>
   </div>
   {article&&<article className="space-y-3" aria-label="Référence"><button className={button} onClick={back}>← Retour aux résultats</button><h1 ref={detail} tabIndex={-1} className="text-2xl font-bold break-words">{article.title}</h1>
    {article.rows.map(r=><section key={r.id} className="space-y-3 rounded-xl border bg-card p-4">
     {r.title!==article.title&&<h3 className="font-semibold">{r.title}</h3>}{r.status==="reserved"&&<p className="flex gap-2 rounded-lg bg-muted p-3 font-semibold"><AlertTriangle size={18}/> À vérifier · pas de verdict</p>}
     {r.requires.length>0&&<p className="text-sm text-muted-foreground">À confirmer : {r.requires.join(" ; ")}</p>}
     <ReferenceBody row={r}/>
     <details className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-semibold">Sources officielles</summary><ul className="mt-2 space-y-2">{r.sources.map((s,i)=><li key={i}>{s.source==="livret-vf"?"Livret français":"Livret éditeur EN 2021"} · p. {s.pages.join(", ")} · {s.section}</li>)}</ul></details>
    </section>)}
   </article>}
  </>}
  {error&&<p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}</p>}
 </div>
}

function ReferenceBody({row}:{row:ReferenceRow}){
 const cells=row.body.map(p=>p.split(" | "));
 const columns=cells[0]?.length??0;
 if(columns>1&&cells.length>1&&cells.every(c=>c.length===columns)){
  return <div className="max-w-full overflow-x-auto" tabIndex={0} aria-label="Tableau"><table className="w-full border-collapse text-left text-sm"><thead><tr>{cells[0].map((c,i)=><th key={i} scope="col" className="border-b bg-muted/40 p-2 font-semibold">{c}</th>)}</tr></thead><tbody>{cells.slice(1).map((cells,i)=><tr key={i}>{cells.map((c,j)=>j===0?<th key={j} scope="row" className="border-b p-2 text-left font-medium">{c}</th>:<td key={j} className="border-b p-2">{c}</td>)}</tr>)}</tbody></table></div>;
 }
 return <>{row.body.map((p,i)=><p key={i} className="break-words leading-relaxed">{p}</p>)}</>;
}
