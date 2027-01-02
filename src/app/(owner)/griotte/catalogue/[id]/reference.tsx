"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {GuideBlocks} from "@/components/rules-guide/guide-content";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import type {catalogueBrowse,catalogueArticle,catalogueMissingPrompt} from "@/lib/griotte/catalogue-authority";
type Catalog=ReturnType<typeof catalogueBrowse>;
type Article=ReturnType<typeof catalogueArticle>;
type Prompt=NonNullable<ReturnType<typeof catalogueMissingPrompt>>;
type View=Catalog|Exclude<Article,{status:"withheld"}>|{status:"withheld";state:"inconnu"|"incompatible";prompt:Prompt|null};
type Choice={key:string;value:string|boolean|number;label:string;valueLabel:string};
type Action={kind:"catalogue";query:string}|{kind:"article";id:string;revision:string};
export function CatalogueReference({gameId,initialQuery}:{gameId:string;initialQuery:string}){
 const [query,setQuery]=useState(initialQuery),[view,setView]=useState<View|null>(null),[busy,setBusy]=useState(false),[choices,setChoices]=useState<Choice[]>([]),[number,setNumber]=useState(""),[help,setHelp]=useState(false);
 const serial=useRef(0),cancel=useRef<AbortController|null>(null),current=useRef<{action:Action;choices:Choice[]}>({action:{kind:"catalogue",query:initialQuery},choices:[]});
 const load=useCallback(async(action:Action,observations:Choice[])=>{
  const n=++serial.current;cancel.current?.abort();const controller=new AbortController();cancel.current=controller;current.current={action,choices:observations};setView(null);setBusy(true);setHelp(false);setNumber("");
  const timeout=window.setTimeout(()=>controller.abort(),15_000);
  try{
   const facts=Object.fromEntries(observations.map(x=>[x.key,x.value]));
   const payload=action.kind==="catalogue"?{op:"catalogue",gameId,query:action.query,facts}:{op:"article",gameId,id:action.id,revision:action.revision,facts};
   const r=await fetch("/api/griotte/catalogue-reference",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"same-origin",cache:"no-store",signal:controller.signal});
   const result:View=r.ok?await r.json():{status:"blocked"};if(n!==serial.current)return;
   if(result.status==="changed"){setChoices([]);current.current.choices=[];}
   setView(result);
  }catch{if(n===serial.current)setView({status:"blocked"});}
  finally{window.clearTimeout(timeout);if(n===serial.current)setBusy(false);}
 },[gameId]);
 const stop=useCallback(()=>{serial.current++;cancel.current?.abort();},[]);
 useEffect(()=>{const timer=window.setTimeout(()=>void load({kind:"catalogue",query:initialQuery},[]),0);return()=>{window.clearTimeout(timer);stop();};},[initialQuery,load,stop]);
 // Revalidate proof whenever the page regains focus and periodically while a
 // verified article is visible. Never persist an article or its proof offline.
 useEffect(()=>{
  if(view?.status!=="article")return;
  const refresh=()=>{if(document.visibilityState!=="hidden")void load(current.current.action,current.current.choices);};
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);window.addEventListener("pageshow",refresh);
  const timer=window.setInterval(refresh,30_000);
  return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("pageshow",refresh);window.clearInterval(timer);};
 },[view?.status,load]);
 function browse(next=choices){void load({kind:"catalogue",query},next);}
 function choose(p:Prompt,value:Choice["value"],label:string){const next=[...choices.filter(x=>x.key!==p.key),{key:p.key,value,label:p.label,valueLabel:label}];setChoices(next);void load(current.current.action,next);}
 function rewind(i:number){const next=choices.slice(0,i);setChoices(next);browse(next);}
 const prompt=view?.status==="catalogue"||view?.status==="withheld"?view.prompt:null;
 return <div className="space-y-4">
  <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();browse();}}><Input className="min-w-0 flex-1" value={query} onChange={e=>setQuery(e.target.value.slice(0,100))} aria-label="Chercher dans les règles" placeholder="Ex. combat, mise en place…"/><Button type="submit" disabled={busy}>Chercher</Button></form>
  {choices.length>0&&<nav aria-label="Contexte confirmé" className="flex flex-wrap gap-2 items-center"><span className="text-sm font-semibold">Contexte :</span>{choices.map((x,i)=><Button key={x.key} variant="outline" size="sm" onClick={()=>rewind(i)} aria-label={`Modifier ${x.label}`}>{x.valueLabel} ↺</Button>)}<Button variant="ghost" size="sm" onClick={()=>rewind(0)}>Réinitialiser</Button></nav>}
  {busy&&<p role="status">Vérification des sources…</p>}
  {view?.status==="blocked"&&<section role="status" className="rounded-xl border bg-card p-4"><p>Les sources, le contexte ou la révision ne sont pas vérifiables. Aucune règle n’est affichée.</p><Button variant="outline" onClick={()=>browse()}>Réessayer</Button></section>}
  {view?.status==="changed"&&<section role="status" className="rounded-xl border bg-card p-4"><p>La révision a changé. Le contexte précédent a été oublié.</p><Button onClick={()=>browse([])}>Reprendre</Button></section>}
  {prompt&&<section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Contexte nécessaire"><h2 className="font-heading text-lg font-bold">{prompt.label}</h2><p className="text-sm text-muted-foreground">Griotte demande uniquement ce qui change la réponse.</p><div className="flex flex-wrap gap-2">
   {prompt.input.kind==="boolean"&&<><Button onClick={()=>choose(prompt,true,"Oui")}>Oui</Button><Button variant="outline" onClick={()=>choose(prompt,false,"Non")}>Non</Button></>}
   {prompt.input.kind==="enum"&&prompt.input.options.map(x=><Button variant="outline" key={x.value} onClick={()=>choose(prompt,x.value,x.label)}>{x.label}</Button>)}
   {prompt.input.kind==="integer"&&<><Input className="w-28" type="number" inputMode="numeric" min={prompt.input.min} max={prompt.input.max} step={1} value={number} onChange={e=>setNumber(e.target.value)} aria-label={prompt.label}/><Button disabled={number.trim()===""||!Number.isInteger(Number(number))||Number(number)<prompt.input.min||Number(number)>prompt.input.max} onClick={()=>choose(prompt,Number(number),number)}>Valider</Button></>}
   <Button variant="ghost" onClick={()=>setHelp(true)}>Je ne sais pas</Button></div>{help&&<p role="status" className="rounded-lg border p-3 text-sm">{prompt.help} Aucune réponse n’est supposée.</p>}</section>}
  {view?.status==="catalogue"&&<section className="space-y-2" aria-label="Références disponibles"><h2 className="font-heading text-lg font-bold">Références disponibles</h2>{!view.items.length&&!prompt&&<p>Aucune fiche vérifiée pour cette recherche et ce contexte.</p>}{view.items.map(x=><button type="button" className="block w-full rounded-xl border bg-card p-3 text-left hover:bg-accent" key={x.id} onClick={()=>void load({kind:"article",id:x.id,revision:view.revision},choices)}><span className="block font-semibold break-words">{x.title}</span><span className="text-xs text-muted-foreground">{x.theme}{x.partial?" · extrait qualifié":""}</span></button>)}</section>}
  {view?.status==="catalogue"&&view.archives?.length&&<section aria-label="Sources complémentaires archivées" className="space-y-2 rounded-xl border bg-card p-3"><h2 className="font-heading font-semibold text-sm">Sources complémentaires archivées</h2><p className="text-xs text-muted-foreground">Capture officielle conservée, hors preuves paginées et sans réponse automatique fondée sur cette seule source.</p><ul className="space-y-1 text-sm">{view.archives.map(a=><li key={a.id}><a href={a.url} target="_blank" rel="noopener noreferrer" className="underline break-words">{a.title}</a><span className="text-xs text-muted-foreground"> · {a.section} · {a.capturedAt}</span></li>)}</ul></section>}
  {view?.status==="withheld"&&!prompt&&<p role="status">Cette règle ne s’applique pas au contexte déclaré.</p>}
  {view?.status==="article"&&<article className="space-y-4 rounded-xl border bg-card p-4"><Button variant="ghost" onClick={()=>browse()}>← Résultats</Button><h2 className="font-heading text-xl font-bold break-words">{view.title}</h2>{view.partial&&<p className="text-sm text-muted-foreground">Extrait vérifié uniquement ; la fiche complète peut comporter d’autres cas.</p>}{view.body.essentiel.length>0&&<GuideBlocks blocks={view.body.essentiel} links={{base:"",titles:{},restrictToTitles:true}}/>}{view.body.detail.length>0&&<GuideBlocks blocks={view.body.detail} links={{base:"",titles:{},restrictToTitles:true}}/>}<details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Sources vérifiées ({view.proof.length})</summary><ul className="mt-2 space-y-2 text-sm">{view.proof.map(p=><li key={p.anchorId}>{p.doc} · {p.section} · p. {p.pages.join(", ")}{p.pages.some((n,i)=>n!==p.pdfPages[i])?` (PDF p. ${p.pdfPages.join(", ")})`:""}</li>)}</ul></details>{view.links.map(x=><Button key={x.id} variant="outline" onClick={()=>void load({kind:"article",id:x.id,revision:view.revision},choices)}>{x.title}</Button>)}</article>}
 </div>;
}
