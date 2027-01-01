"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,BookOpen} from "lucide-react";
import {GuideLearningPath} from "./guide-learning";
import {guideLearningSchema,type GuideLearning} from "@/lib/validation/guide-learning";
import {Button} from "@/components/ui/button";

export function SafeGriotteLearning({gameId}:{gameId:string}){
 const [pack,setPack]=useState<GuideLearning|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let controller:AbortController|null=null;let generation=0;
  const visibleNow=()=>document.visibilityState!=="hidden";
  const clear=()=>{controller?.abort();controller=null;++generation;setPack(null);setBusy(false);};
  async function load(){
   clear();if(!navigator.onLine||!visibleNow()){setError(true);return;}
   const c=new AbortController();controller=c;const token=++generation;setBusy(true);setError(false);
   try{
    const r=await fetch("/api/griotte/learning/"+encodeURIComponent(gameId),{cache:"no-store",credentials:"same-origin",signal:c.signal});
    if(!r.ok)throw Error();
    const data=await r.json();const p=guideLearningSchema.safeParse(data.pack);
    if(!p.success)throw Error();
    if(token===generation&&!c.signal.aborted&&visibleNow()&&navigator.onLine){setPack(p.data);setBusy(false);}
   }catch{if(token===generation&&!c.signal.aborted){setPack(null);setError(true);setBusy(false);}}
  }
  const hide=()=>{clear();setError(true);};
  const visible=()=>{if(document.visibilityState==="hidden")hide();else void load();};
  const show=()=>void load();
  const task=window.setTimeout(show,0);
  window.addEventListener("offline",hide);window.addEventListener("online",show);
  window.addEventListener("pagehide",hide);window.addEventListener("pageshow",show);
  document.addEventListener("visibilitychange",visible);
  return()=>{window.clearTimeout(task);controller?.abort();++generation;window.removeEventListener("offline",hide);window.removeEventListener("online",show);window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",show);document.removeEventListener("visibilitychange",visible);};
 },[gameId,retry]);
 const rulesHref="/library/"+gameId+"/griotte";
 return <main className="mx-auto w-full max-w-5xl min-w-0 px-1 py-2 sm:px-6 sm:py-7 space-y-3">
  <Link href={rulesHref} prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="size-4" aria-hidden/> Retour à Griotte</Link>
  <header className="rounded-2xl border border-border bg-card p-3 sm:p-6">
   <div className="flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="size-4" aria-hidden/> Jeu de base uniquement</div>
   <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">Apprendre Arcs</h1>
   <p className="mt-1 text-sm text-muted-foreground">Matériel, préparation et règles illustrées pour une session unique, à 2, 3 ou 4 joueurs. Les extensions suivent leur propre consultation.</p>
  </header>
  {busy&&<p role="status">Vérification du parcours…</p>}
  {error&&!busy&&<div role="alert" className="rounded-lg border p-4 space-y-2"><p>Le parcours n’est pas disponible. Vérifie ta connexion puis réessaie.</p><Button onClick={()=>setRetry(x=>x+1)}>Réessayer</Button></div>}
  {pack&&!busy&&<GuideLearningPath pack={pack} base={"/library/"+gameId+"/guide"} gameName="Arcs" rulesHref={rulesHref}/>}
 </main>;
}
