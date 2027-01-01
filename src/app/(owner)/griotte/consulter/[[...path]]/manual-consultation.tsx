"use client";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Mascot } from "@/components/shared/mascot";
import { GuideBlocks } from "@/components/rules-guide/guide-content";
import { Button, buttonVariants } from "@/components/ui/button";
import { consultationPath, rootSetupFactLabel, type ConsultationResponse, type ConsultationPrompt } from "@/lib/griotte/consultation-view";
import { parseConsultationFacts, type ConsultationDescriptor, type ConsultationFacts, type ConsultationRequest } from "@/lib/validation/griotte-consultation";
import { cn } from "@/lib/utils";


const names:Record<string,string>={profil:"Palier A Débutant, coop. 2–4",joueurs:"Joueurs","module:riviere":"Compagnie de la Rivière","faction:marquise":"Marquise","faction:canopee":"Canopée","faction:culte":"Culte des Lézards","setup-method":"Installation de faction"};
type Route={kind:"home"|"theme"|"article"|"invalid";path:string;id?:string};
type DescriptorView=Extract<ConsultationResponse,{status:"descriptor"}>;
type ThemeView=Extract<ConsultationResponse,{status:"home"}>["themes"];
function parsePath(path:string,base:string):Route{
 if(path===base||path===base+"/")return {kind:"home",path:base};
 const match=path.slice(base.length).match(/^\/(theme|fiche)\/([a-z0-9-]+)$/);
 if(path.startsWith(base+"/")&&match)return {kind:match[1]==="theme"?"theme":"article",path,id:match[2]};
 return {kind:"invalid",path};
}
function same(a:unknown,b:ConsultationDescriptor){
 if(!a||typeof a!=="object")return false;
 const d=a as Partial<ConsultationDescriptor>;
 return d.gameId===b.gameId&&d.edition===b.edition&&d.version===b.version&&d.packSha===b.packSha;
}
async function request(body:ConsultationRequest):Promise<ConsultationResponse>{
 const r=await fetch("/api/griotte/consulter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(8_000)});
 return r.json();
}
export function ManualConsultation({game}:{game:"root"|"eclipse"|"eternal"|"arcs"}){
 const base=consultationPath(game);
 const storageKey="mpg-griotte-consultation-context-v1"+(game==="root"?"":"-"+game);
 const [playerInput,setPlayerInput]=useState("");
 const [descriptor,setDescriptor]=useState<DescriptorView|null>(null);
 const [view,setView]=useState<ConsultationResponse|null>(null);
 const [themes,setThemes]=useState<ThemeView>([]);
 const [facts,setFacts]=useState<ConsultationFacts>({});
 const [route,setRoute]=useState<Route>({kind:"home",path:base});
 const [message,setMessage]=useState("Vérification de la révision…");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const serial=useRef(0);
 const current=useRef<{d:DescriptorView|null;f:ConsultationFacts;r:Route;stale:boolean}>({d:null,f:{},r:{kind:"home",path:base},stale:false});
 const proofRef=useRef<HTMLDetailsElement>(null);
 const articleRef=useRef<HTMLElement>(null);

 const persist=useCallback(()=>{
  const {d,f,r,stale}=current.current;if(!d||stale)return;
  try{sessionStorage.setItem(storageKey,JSON.stringify({descriptor:d.descriptor,facts:f,path:r.path}));}
  catch{setNotice("Le contexte ne peut pas être conservé après rechargement. Les champs nécessaires seront redemandés.");}
 },[storageKey]);
 const clearSaved=useCallback(()=>{try{sessionStorage.removeItem(storageKey);}catch{/* no storage */}},[storageKey]);
 const changed=useCallback(()=>{
  current.current.stale=true;current.current.f={};clearSaved();setFacts({});setView(null);
  setMessage("La révision ou la source a changé. Aucun contexte ni article n’a été restauré. Choisis Tous les thèmes pour reprendre.");
 },[clearSaved]);

 const renderRoute=useCallback(async()=>{
  const n=++serial.current;
  const {d,f,r,stale}=current.current;
  setView(null);setBusy(true);setMessage("");
  if(stale||!d){setBusy(false);setMessage("La révision doit être vérifiée. Choisis Tous les thèmes pour reprendre.");return;}
  if(r.kind==="invalid"){setBusy(false);setMessage("Ce lien ne relève pas de la tranche de consultation. Retourne aux thèmes.");return;}
  try{
   const h=await request({op:"home",descriptor:d.descriptor,facts:f});
   if(n!==serial.current)return;
   if(h.status==="changed"){changed();return;}
   if(h.status==="withheld"){setThemes([]);setView(h);return;}
   if(h.status!=="home"){setMessage("Le guide, sa source ou le contexte ne sont plus vérifiables. Aucune fiche n’est affichée.");return;}
   setThemes(h.themes);
   if(r.kind==="home"){setView(h);return;}
   if(r.kind==="theme"||r.kind==="article"){
    const a=await request({op:r.kind,id:r.id!,descriptor:d.descriptor,facts:f});
    if(n!==serial.current)return;
    if(a.status==="changed"){changed();return;}
    if(a.status==="blocked"){setMessage("Ce lien ne relève pas de cette tranche ou sa source n’est plus vérifiable. Retourne aux thèmes.");return;}
    setView(a);
   }
  }catch{if(n===serial.current)setMessage("Connexion interrompue. Aucune fiche n’a été restaurée.")}
  finally{if(n===serial.current)setBusy(false);}
 },[changed]);

 const boot=useCallback(async(restore:boolean)=>{
  const n=++serial.current;setView(null);setBusy(true);setMessage("Vérification de la révision…");
  try{
   const d=await request(game==="root"?{op:"descriptor"}:{op:"descriptor",game});
   if(n!==serial.current)return;
   if(d.status!=="descriptor"){current.current.d=null;setDescriptor(null);setMessage("Aucune révision et source vérifiées pour ce pilote. Tu peux reprendre la lecture générale du guide.");return;}
   current.current.d=d;setDescriptor(d);
   current.current.r=parsePath(window.location.pathname,base);setRoute(current.current.r);
   current.current.f={};current.current.stale=false;
   if(restore)try{
    const raw=sessionStorage.getItem(storageKey);
    if(raw){
     const saved=JSON.parse(raw);
     if(!same(saved.descriptor,d.descriptor)){changed();return;}
     const parsed=parseConsultationFacts(d.descriptor,saved.facts);
     if(parsed.success)current.current.f=parsed.data;
     else clearSaved();
    }
   }catch{setNotice("Le contexte n’a pas pu être restauré. Les champs nécessaires seront vérifiés de nouveau.");}
   setFacts(current.current.f);persist();void renderRoute();
  }catch{if(n===serial.current)setMessage("La révision du guide ne peut pas être vérifiée. Aucune fiche n’est affichée.")}
  finally{if(n===serial.current)setBusy(false);}
 },[base,game,storageKey,changed,clearSaved,persist,renderRoute]);

 const invalidate=useCallback(()=>{serial.current++;},[]);
 useEffect(()=>{const timer=window.setTimeout(()=>void boot(true),0);return()=>{window.clearTimeout(timer);invalidate();};},[boot,invalidate]);
 useEffect(()=>{
  const pop=()=>{current.current.r=parsePath(window.location.pathname,base);setRoute(current.current.r);persist();void renderRoute();};
  window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop);
 },[base,persist,renderRoute]);

 const navigate=useCallback((path:string)=>{
  current.current.r=parsePath(path,base);setRoute(current.current.r);
  if(window.location.pathname!==path)window.history.pushState(null,"",path);
  if(current.current.stale||!current.current.d){clearSaved();void boot(false);return;}
  persist();void renderRoute();
 },[base,boot,clearSaved,persist,renderRoute]);

 function setFact(key:string,value:boolean|string|number|undefined){
  if(!current.current.d)return;
  const next:Record<string,unknown>={...current.current.f};if(game==="arcs"&&key==="mode"){delete next["module:options"];delete next["card:mystique"];delete next.profil;}if(game==="eclipse"&&(key==="mode"||key==="joueurs"))delete next.profil;if(value===undefined)delete next[key];else Object.assign(next,{[key]:value});
  const parsed=parseConsultationFacts(current.current.d.descriptor,next);
  if(!parsed.success)return;
  current.current.f=parsed.data;setFacts(parsed.data);persist();void renderRoute();
 }
 // Any return to the tab, browser bfcache restoration, or active 30s heartbeat revalidates the live source/revision.
 // No text/proof is cached in storage and no background requests are made while the tab is hidden.
 useEffect(()=>{
  if(view?.status!=="article")return;
  const id=view.id;
  let active=true;
  const verify=async()=>{
   if(!active||document.visibilityState==="hidden")return;
   const {d,f,r}=current.current;if(!d||r.id!==id)return;
   try{
    const q=await request({op:"validate",id,descriptor:d.descriptor,facts:f});
    if(!active||current.current.r.id!==id)return;
    if(q.status!=="valid"){serial.current++;if(q.status==="changed")changed();else{setView(null);setMessage("La source ou le contexte n’est plus vérifiable. La fiche a été masquée.");}}
   }catch{if(active&&current.current.r.id===id){serial.current++;setView(null);setMessage("Connexion interrompue. La fiche n’est plus vérifiée.");}}
  };
  // Returning to a visible tab must not briefly display stale proof while slow validation runs.
  const refresh=()=>{if(document.visibilityState!=="hidden"){setView(null);void renderRoute();}};
  const pageShow=(event:PageTransitionEvent)=>{if(event.persisted){setView(null);void renderRoute();}};
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);window.addEventListener("pageshow",pageShow);
  const timer=window.setInterval(()=>{void verify();},30_000);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("pageshow",pageShow);};
 },[view,changed,renderRoute]);
 useEffect(()=>{if(view?.status==="article")articleRef.current?.focus({preventScroll:true});},[view]);

 const onArticleLink=(e:MouseEvent<HTMLElement>)=>{
  const a=(e.target as HTMLElement).closest("a");if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  const path=a.getAttribute("href");if(path?.startsWith(base+"/fiche/")){e.preventDefault();e.stopPropagation();navigate(path);}
 };
 const parent=view?.status==="article"?themes.find(x=>x.id===view.themeId):null;
 const selectedTheme=route.kind==="theme"?themes.find(x=>x.id===route.id):parent;
 const prompt:ConsultationPrompt|null=view?.status==="theme"||view?.status==="withheld"?view.prompt:null;
 const unavailable=view?.status==="theme"&&view.state==="incompatible"||view?.status==="withheld"&&view.state==="incompatible";
 const allThemes=()=>navigate(base);
 return <div className="mx-auto max-w-[760px] space-y-4 py-4">
  <Link href="/griotte" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">← Griotte</Link>
  <header className="flex items-center justify-between gap-3"><div>
   <p className="text-sm font-bold uppercase tracking-wide text-primary">Pilote · {game==="root"?"Root":game==="eclipse"?"Eclipse : Second Dawn":game==="arcs"?"Arcs":"Eternal Decks"}</p>
   <h1 className="font-heading text-2xl font-bold sm:text-3xl">Consulter les règles</h1>
   <p className="mt-1 text-sm text-muted-foreground">{descriptor?descriptor.editionText:"Lecture ciblée, sans verdict automatique."}</p>
  {game==="eternal"&&<p className="mt-1 text-xs text-muted-foreground">Palier A · Débutant · coopération 2–4 joueurs ; hors entraînement et autres profils.</p>}
  {game==="arcs"&&<p className="mt-1 text-xs text-muted-foreground">{descriptor?.counts?.total===21?"Session unique à 2–4 : choisissez le jeu de base ou les règles Héros & Savoirs disponibles. Les cartes non vérifiées et la campagne restent hors périmètre.":"Session unique standard à 2–4, sans extension ni effet de carte modifiant la règle. Campagne et Héros & Savoirs non qualifiés ici."}</p>}
  {game==="eclipse"&&<p className="mt-1 text-xs text-muted-foreground">{descriptor?.counts?"Jeu de base standard · Terriens uniquement, sans Portails ni modules facultatifs. Les autres espèces restent hors périmètre.":"Jeu de base · règles générales uniquement ; espèces et extensions non couvertes."}</p>}
  </div><Mascot state="chercher" size={56}/></header>
  <nav aria-label="Consultation" className="sticky top-0 z-30 rounded-xl border bg-card/95 p-2 shadow-xs backdrop-blur">
   <div className="flex flex-wrap items-center gap-2">
    <Button variant="outline" onClick={allThemes}>Tous les thèmes</Button>
    {parent&&<Button variant="quiet" onClick={()=>navigate(base+"/theme/"+parent.id)}>Retour au thème</Button>}
    <span className="min-w-0 text-sm text-muted-foreground">{selectedTheme?.title??(route.kind==="article"?"Lien de fiche":"")}{view?.status==="article"?" / "+view.title:""}</span>
   </div>
  </nav>
  {Object.keys(facts).length>0&&<div className="space-y-1"><p className="text-xs font-semibold text-muted-foreground">Choix déclarés · modifiables</p><div className="flex flex-wrap gap-2">{Object.entries(facts).map(([key,value])=><Button key={key} variant="outline" data-fact={key} onClick={()=>setFact(key as keyof ConsultationFacts,undefined)}>{rootSetupFactLabel(game,key,value)??(((game==="eclipse"&&key==="profil"?"Terriens sans portails ni modules facultatifs":game==="arcs"&&key==="profil"?"Aucun effet modificateur externe confirmé":game==="arcs"&&key==="card:mystique"?"Carte Mystique VF vérifiée":names[key]??key))+" : "+(value===true?"Oui":value===false?"Non":value==="unknown"?"Inconnu":key==="setup-method"?value==="standard"?"Standard":"Carte":String(value)))} · Modifier</Button>)}</div></div>}
  {notice&&<p className="text-sm text-muted-foreground" role="status">{notice}</p>}
  {busy&&<p className="text-sm text-muted-foreground" role="status">Vérification en cours…</p>}
  {message&&<p role="status" className="rounded-lg border bg-card p-3 text-sm">{message}</p>}
  {view?.status==="home"&&<div className="space-y-4">{(["general","faction"] as const).filter(group=>view.themes.some(t=>t.group===group)).map(group=><section key={group} className="space-y-2 rounded-xl border bg-card p-4"><h2 className="font-heading text-lg font-bold">{group==="general"?"Règles générales":"Factions"}</h2><div className="grid gap-2 sm:grid-cols-2">{view.themes.filter(t=>t.group===group).map(t=><Button key={t.id} variant="outline" className="justify-start text-left" data-theme={t.id} onClick={()=>navigate(base+"/theme/"+t.id)}>{t.title}</Button>)}</div></section>)}</div>}
  {view?.status==="theme"&&view.items.length>0&&<section className="space-y-2"><h2 className="font-heading text-lg">Choisis la fiche à consulter</h2>{view.items.map(item=><Button key={item.id} variant="outline" className="flex w-full justify-start text-left" data-fiche={item.id} onClick={()=>navigate(item.href)}>{item.title}</Button>)}</section>}
  {unavailable&&<p role="status" className="rounded-lg bg-card p-3 text-sm">{view?.status==="withheld"&&view.reason?view.reason:game==="eternal"&&facts.profil!==true?"Ce pilote couvre uniquement le Palier A Débutant en coopération à 2–4 joueurs. Modifie le profil déclaré pour reprendre.":"Cette fiche ou ce thème ne s’applique pas au contexte déclaré."}</p>}
  {prompt&&<section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Contexte nécessaire"><h2 className="font-heading text-xl">{prompt.label}</h2><p className="text-sm text-muted-foreground">{prompt.help}</p>
   <div className="flex flex-wrap gap-2">
    {prompt.input?.kind==="boolean"||!prompt.input&&(prompt.key==="profil"||prompt.key.startsWith("module:")||prompt.key.startsWith("faction:"))?<><Button onClick={()=>setFact(prompt.key,true)}>Oui</Button><Button variant="outline" onClick={()=>setFact(prompt.key,false)}>Non</Button></>:null}
    {prompt.input?.kind==="enum"&&prompt.input.options.map(option=><Button variant="outline" key={option.value} onClick={()=>setFact(prompt.key,option.value)}>{option.label}</Button>)}
    {prompt.input?.kind==="integer"&&<form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();const n=Number(playerInput);if(/^-?\d{1,4}$/.test(playerInput)&&prompt.input?.kind==="integer"&&n>=prompt.input.min&&n<=prompt.input.max)setFact(prompt.key,n);}}><input aria-label={prompt.label} inputMode="numeric" value={playerInput} onChange={e=>setPlayerInput(e.target.value)} className="min-h-11 w-20 rounded-lg border bg-background px-2"/><Button type="submit" disabled={!/^-?\d{1,4}$/.test(playerInput)||Number(playerInput)<prompt.input.min||Number(playerInput)>prompt.input.max}>Confirmer</Button></form>}
    {!prompt.input&&prompt.key==="joueurs"&&<>{(game==="eternal"?[2,3,4]:[2,3,4,5,6]).map(n=><Button key={n} variant="outline" onClick={()=>setFact("joueurs",n)}>{n}</Button>)}<form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();if((game==="eternal"?/^[2-4]$/:/^[2-6]$/).test(playerInput))setFact("joueurs",Number(playerInput));}}><input aria-label="Nombre de joueurs" inputMode="numeric" pattern={game==="eternal"?"[2-4]":"[2-6]"} maxLength={1} value={playerInput} onChange={e=>setPlayerInput(e.target.value)} className="min-h-11 w-20 rounded-lg border bg-background px-2"/><Button type="submit" disabled={!(game==="eternal"?/^[2-4]$/:/^[2-6]$/).test(playerInput)}>Confirmer</Button></form></>}
    <Button variant="quiet" onClick={()=>setFact(prompt.key,"unknown")}>Je ne sais pas</Button>
   </div></section>}
  {view?.status==="article"&&<article ref={articleRef} tabIndex={-1} data-reading-paper data-guided-article className="space-y-4 rounded-xl border bg-card p-4 outline-none sm:p-6 [--guide-link:var(--primary)] [--guide-highlight:var(--accent)]" onClickCapture={onArticleLink}>
   <p className="text-xs font-semibold text-muted-foreground">Fiche existante · lecture volontaire</p><h2 className="font-heading text-2xl font-bold">{view.title}</h2>{view.notice&&<p className="text-sm text-muted-foreground">{view.notice}</p>}
   <Button variant="quiet" className="underline underline-offset-2" onClick={()=>{if(proofRef.current){proofRef.current.open=true;proofRef.current.scrollIntoView({block:"start"});proofRef.current.querySelector("summary")?.focus({preventScroll:true});}}}>Voir les sources</Button>
   {view.body.essentiel.length>0&&<section aria-label="L’essentiel" className="space-y-2"><h3 className="font-heading text-lg">L’essentiel</h3><GuideBlocks blocks={view.body.essentiel} links={{base,titles:view.titles,restrictToTitles:view.qualification==="v1"}}/></section>}
   {view.body.detail.length>0&&<section aria-label="Détail" className="space-y-2"><h3 className="font-heading text-lg">Détail</h3><GuideBlocks blocks={view.body.detail} links={{base,titles:view.titles,restrictToTitles:view.qualification==="v1"}}/></section>}
   <details ref={proofRef} className="scroll-mt-32 border-t pt-2 text-sm text-muted-foreground" data-consultation-proof>
    <summary className="cursor-pointer rounded min-h-11 py-2 font-semibold">Sources et révision</summary>{view.projectionReview&&<div data-pv-projection-proof className="space-y-1 border-l pl-3"><p>Relecture spécifique du périmètre partiel</p><p className="break-all text-xs">Matrice : {view.projectionReview.statementSha}</p><p className="break-all text-xs">Relecture : {view.projectionReview.scopeReviewSha}</p></div>}{view.proof.map((p,i)=><div key={i} className="space-y-1 border-l pl-3"><p>{p.edition} · {p.section} · {p.printedMapping?"p. imprimée(s) ":"p. "}{p.pages.join(", ")}</p>{p.printedMapping&&<p>Fichier PDF : p. {p.printedMapping.pdfPages.join(", ")} sur {p.printedMapping.physicalTotal} (décalage de +2).</p>}<p className="break-all text-xs">PDF SHA-256 : {p.sha256}</p><p className="break-all text-xs">Révision : {p.revision}</p>{p.packSha&&<p className="break-all text-xs">Qualification : {p.anchorId} · {p.packSha}</p>}</div>)}
   </details>
  </article>}
  <p className="text-sm text-muted-foreground">{descriptor?.counts?`${descriptor.counts.qualified} fiches sur ${descriptor.counts.total}`:game==="root"?"13 fiches sur 74":game==="eclipse"?"6 fiches sur 22":"6 fiches sur 36"} dans ce pilote. Une fiche absente du parcours n’implique pas que la règle n’existe pas.{descriptor&&game!=="arcs"&&<> <Link href={descriptor.guideHref} className={cn(buttonVariants({variant:"link"}),"whitespace-normal px-0")}>Ouvrir le guide général</Link>.</>}</p>
 </div>;
}
