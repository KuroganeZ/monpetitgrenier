"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Boxes, Check, ChevronDown, ClipboardList, RotateCcw, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GuideLearning, LearningConfiguration, LearningExercise, LearningLesson } from "@/lib/validation/guide-learning";
import { EMPTY_LEARNING, finishLearningStep, learningKey, parseLearningProgress, reviewedLearningAmendment, migrateReviewedLearningProgress, type LearningProgress } from "@/lib/rules-guide/learning";
import type { GuideContext } from "@/lib/rules-guide/context";
import { KnownRulesButton, type KnownRules } from "./guide-chapter";
import { LearningDialog, LearningGallery, LearningMascot, LearningSources, MaterialVisual, type GalleryContent } from "./guide-learning-visuals";

const EVENT = "mpg-apprentissage-change";
const memory = new Map<string, string>();
function subscribe(change: () => void) {
  window.addEventListener("storage", change);
  window.addEventListener(EVENT, change);
  return () => { window.removeEventListener("storage", change); window.removeEventListener(EVENT, change); };
}
function read(key: string) {
  try { return window.localStorage.getItem(key) ?? memory.get(key) ?? null; }
  catch { return memory.get(key) ?? null; }
}
function write(key: string, value: string) {
  memory.set(key, value);
  try { window.localStorage.setItem(key, value); } catch { /* repli en mémoire */ }
  window.dispatchEvent(new Event(EVENT));
}
function useLocal(key: string) {
  return useSyncExternalStore(subscribe, () => read(key), () => null);
}

const action = cn(buttonVariants(), "min-h-11 min-w-0 whitespace-normal text-center");
const outline = cn(buttonVariants({ variant: "outline" }), "min-h-11 min-w-0 whitespace-normal text-center");
const quiet = "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring";

// Les changements de vue déclenchés par l'utilisateur doivent rendre le
// focus au contenu nouveau (sans mouvement animé ni déplacement au reload).
function focusLearning(selector: string) {
  window.requestAnimationFrame(() => {
    const element = document.querySelector<HTMLElement>(selector);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: "start", behavior: "instant" });
  });
}

export function GuideLearningPath({ pack, base, gameName, initialContext, knownRules, rulesHref, materialOnly=false, continueHref, lockedPlayers }: {
  pack: GuideLearning; base: string; gameName: string; initialContext?: GuideContext; knownRules?: KnownRules | null; rulesHref?: string; materialOnly?: boolean; continueHref?:string; lockedPlayers?:number;
}) {
  const chooseKey = learningKey(base, pack.version);
  useEffect(() => {
    const migration=reviewedLearningAmendment(pack.version);
    if(!migration)return;
    for(const c of pack.configurations){
      const target=learningKey(base,pack.version,c.id);
      if(read(target)!==null)continue; // never overwrite progress already created on the new version.
      const old=read(learningKey(base,migration.fromVersion,c.id));
      const progress=migrateReviewedLearningProgress(old,c,pack.version);
      if(progress)write(target,JSON.stringify(progress));
    }
    if(read(chooseKey)===null){
      const old=read(learningKey(base,migration.fromVersion));
      if(old&&pack.configurations.some(c=>c.id===old))write(chooseKey,old);
    }
  },[base,chooseKey,pack]);
  const selected = useLocal(chooseKey);
  const config = pack.configurations.find(c => c.id === selected && (lockedPlayers===undefined || c.joueurs===lockedPlayers));
  const [changing, setChanging] = useState(false);
  return (
    <section aria-label="Parcours illustré avec Griotte" className="min-w-0 space-y-4">
      {!config || changing ? (
        <LearningSetup
          key={config?.id ?? "new"}
          pack={pack} gameName={gameName} rulesHref={rulesHref} initialPlayers={config?.joueurs ?? initialContext?.joueurs ?? null} lockedPlayers={lockedPlayers}
          onSelect={id => { write(chooseKey, id); setChanging(false); focusLearning("#learning-material-title, #learning-step"); }}
          onCancel={config ? () => { setChanging(false); focusLearning("#learning-config-change"); } : undefined}
        />
      ) : (
        <LearningJourney key={config.id} config={config} base={base} version={pack.version} knownRules={knownRules} rulesHref={rulesHref} materialOnly={materialOnly} continueHref={continueHref} onChange={() => { setChanging(true); focusLearning("#learning-setup-title"); }} />
      )}
    </section>
  );
}

function LearningSetup({ pack, gameName, initialPlayers, onSelect, onCancel, rulesHref, lockedPlayers }: {
  pack: GuideLearning; gameName: string; initialPlayers: number | null; lockedPlayers?:number;
  onSelect: (id: string) => void; onCancel?: () => void; rulesHref?: string;
}) {
  const counts = [...new Set(pack.configurations.map(c => c.joueurs))].sort((a, b) => a - b);
  const [players, setPlayers] = useState<number | null>(counts.includes(initialPlayers ?? -1) ? initialPlayers : counts.length === 1 ? counts[0] : null);
  const choices = pack.configurations.filter(c => c.joueurs === players);
  const [choice, setChoice] = useState("");
  const chosen = lockedPlayers!==undefined&&players!==lockedPlayers?undefined:(choices.find(c => c.id === choice) ?? (choices.length === 1 ? choices[0] : undefined));
  return (
    <div id="materiel" className="min-w-0 scroll-mt-24 rounded-xl border bg-card p-4 sm:p-5">
      <LearningMascot state="accueillir" size={96}><h2 id="learning-setup-title" tabIndex={-1} className="scroll-mt-24 font-heading text-2xl font-bold outline-none">Préparons {gameName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Choisis une configuration documentée. Griotte te montrera le matériel et les étapes adaptées à cette table.</p>
      </LearningMascot>
      <fieldset className="mt-4 min-w-0">
        <legend className="text-sm font-bold">Combien de joueurs ?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {counts.map(n => <button key={n} type="button" aria-pressed={players === n} disabled={lockedPlayers!==undefined&&n!==lockedPlayers} onClick={() => { setPlayers(n); setChoice(""); }}
            className={cn(outline, "min-w-11", players === n && "border-primary bg-primary text-primary-foreground")}>{n}</button>)}
        </div>
      </fieldset>
      {choices.length > 0 ? (
        <fieldset className="mt-4 min-w-0 space-y-2">
          <legend className="text-sm font-bold">Configuration</legend>
          {choices.map(c => (
            <label key={c.id} className={cn("flex min-h-11 min-w-0 cursor-pointer items-start gap-2 rounded-lg border p-3", chosen?.id === c.id && "border-primary bg-accent")}>
              <input type="radio" name="learning-configuration" value={c.id} checked={chosen?.id === c.id}
                onChange={() => setChoice(c.id)} className="mt-1 size-4 shrink-0 accent-primary" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <strong className="block text-sm">{c.label}</strong>
                {c.mode ? <span className="block text-xs text-muted-foreground">{c.mode}</span> : null}
                {c.factions?.length ? <span className="block text-xs text-muted-foreground">{c.factions.join(" · ")}</span> : null}
                {c.modules ? <span className="block text-xs text-muted-foreground">{c.modules.length ? c.modules.join(" · ") : "Jeu de base uniquement"}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      ) : <p className="mt-3 text-sm text-muted-foreground">Sélectionne le nombre de joueurs pour afficher les configurations couvertes.</p>}
      <p className="mt-3 text-xs text-muted-foreground">{rulesHref ? <>Ce parcours couvre les configurations proposées, extensions comprises lorsqu’elles sont listées. Pour une configuration non proposée, <Link href={rulesHref} prefetch={false} className="underline">consulte les références disponibles avec Griotte</Link>.</> : <>Si ta configuration n&apos;est pas proposée, utilise les fiches du guide et le livret. Ce parcours n&apos;invente pas de préparation hors périmètre. Les filtres à table se règlent séparément dans Ma partie.</>}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={action} disabled={!chosen} onClick={() => chosen && onSelect(chosen.id)}><Boxes aria-hidden /> Sortir le matériel</button>
        {onCancel ? <button type="button" className={outline} onClick={onCancel}>Annuler</button> : null}
      </div>
    </div>
  );
}

function LearningJourney({ config, base, version, onChange, knownRules, rulesHref, materialOnly, continueHref }: { config: LearningConfiguration; base: string; version: string; onChange: () => void; knownRules?: KnownRules | null; rulesHref?: string; materialOnly?: boolean; continueHref?:string }) {
  const key = learningKey(base, version, config.id);
  const raw = useLocal(key);
  const progress = useMemo(() => parseLearningProgress(raw, config), [raw, config]);
  const update = (change: (p: LearningProgress) => LearningProgress) => write(key, JSON.stringify(change(parseLearningProgress(read(key), config))));
  const [materialOpen, setMaterialOpen] = useState(false);
  const [gallery, setGallery] = useState<GalleryContent | null>(null);
  const [reset, setReset] = useState(false);
  const active = config.etapes.find(e => e.id === progress.active) ?? config.etapes[0];
  const index = config.etapes.findIndex(e => e.id === active.id);
  const allDone = progress.completed.length === config.etapes.length;
  const toggleMaterial = (id: string) => update(p => ({ ...p, checked: p.checked.includes(id) ? p.checked.filter(x => x !== id) : [...p.checked, id] }));
  function focusLesson() {
    window.requestAnimationFrame(() => {
      document.getElementById("learning-mobile-index")?.removeAttribute("open");
      const lesson = document.getElementById("learning-step");
      lesson?.focus({ preventScroll: true });
      lesson?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  const validateStep = () => {
    const current = parseLearningProgress(read(key), config);
    // Un double toucher avant le nouveau rendu ne rejoue pas la fin.
    if (!allDone && current.completed.length === config.etapes.length) return;
    const next = finishLearningStep(current, config, active.id);
    // Un exercice non validé ne change ni progression ni écran.
    if (next === current) return;
    write(key, JSON.stringify(next));
    if (current.completed.length < config.etapes.length && next.completed.length === config.etapes.length) {
      focusLearning("#learning-complete-title");
    } else {
      focusLesson();
    }
  };
  const jump = (id: string) => {
    update(p => ({ ...p, active: id, started: true }));
    focusLesson();
  };
  const resume = () => {
    closeMaterial();
    update(p => ({ ...p, started: true, active: p.active ?? config.etapes[0].id }));
    focusLesson();
  };
  const chooseAnswer = (step: LearningLesson, answer: string) => update(p => ({
    ...p, answers: { ...p.answers, [step.id]: answer },
    completed: step.exercice?.choix.some(c => c.id === answer && c.correct) ? p.completed : p.completed.filter(id => id !== step.id),
  }));
  function closeMaterial() {
    setMaterialOpen(false);
    if (window.location.hash === "#materiel") {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
    }
  }
  useEffect(() => {
    const openFromHash = () => { if (!materialOnly && window.location.hash === "#materiel" && progress.started) setMaterialOpen(true); };
    // Au montage ou après un lien d'accès rapide ; l'index reste inchangé.
    const task = window.setTimeout(openFromHash, 0);
    window.addEventListener("hashchange", openFromHash);
    return () => { window.clearTimeout(task); window.removeEventListener("hashchange", openFromHash); };
  }, [progress.started,materialOnly]);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">Ta configuration</p>
          <p className="font-semibold [overflow-wrap:anywhere]">{config.label}</p>
          <p className="text-xs text-muted-foreground">{config.joueurs} joueur{config.joueurs === 1 ? "" : "s"} · {progress.completed.length}/{config.etapes.length} étapes</p>
        </div>
        <button id="learning-config-change" type="button" className={cn(outline, "scroll-mt-24")} onClick={onChange}>Changer</button>
      </div>
      {materialOnly||!progress.started ? (
        <div id="materiel" className="min-w-0 scroll-mt-24 rounded-xl border bg-card p-3 sm:p-5">
          <MaterialChecklist config={config} checked={progress.checked} base={base} version={version} onToggle={toggleMaterial} onGallery={setGallery} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">{progress.checked.length === config.materiel.length ? "Le matériel est prêt." : "Tu peux reprendre cette liste à tout moment."}</p>
            {materialOnly&&continueHref?<Link href={continueHref} className={action}>Ouvrir le parcours <ArrowRight aria-hidden /></Link>:<button type="button" className={action} onClick={resume}>Passer aux étapes <ArrowRight aria-hidden /></button>}
          </div>
        </div>
      ) : (
        <>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <button id="materiel" type="button" className={cn(outline, "scroll-mt-24")} onClick={() => setMaterialOpen(true)}><Boxes aria-hidden /> Matériel · {progress.checked.length}/{config.materiel.length}</button>
            <button type="button" className={quiet} onClick={() => setReset(true)}><RotateCcw className="size-4" aria-hidden /> Recommencer</button>
          </div>
          {allDone ? (
            <section aria-labelledby="learning-complete-title" className="rounded-xl border bg-card p-3 sm:p-5">
              <LearningMascot state="reussir" size={96} animate>
                <h2 id="learning-complete-title" tabIndex={-1} className="scroll-mt-24 font-heading text-2xl font-bold outline-none">Parcours terminé !</h2>
                <p className="mt-1 text-sm text-muted-foreground">Toutes les étapes sont validées. Tu peux les revoir ou consulter les règles à la table.</p>
              </LearningMascot>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={rulesHref ?? base + "#consulter"} prefetch={rulesHref ? false : undefined} className={action}>Retour aux règles <ArrowRight aria-hidden /></Link>
              </div>
              {knownRules ? <div className="mt-4"><KnownRulesButton knownRules={knownRules} /></div> : null}
            </section>
          ) : null}
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(220px,26%)_minmax(0,1fr)]">
            <section id="learning-step" tabIndex={-1} aria-label="Étape du parcours" className="min-w-0 scroll-mt-24 rounded-xl border bg-card p-3 outline-none sm:p-5">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{active.phase} · Étape {index + 1}/{config.etapes.length}</span>
                {progress.completed.includes(active.id) ? <span className="inline-flex items-center gap-1 font-semibold text-teal"><Check className="size-4" aria-hidden /> Terminée</span> : null}
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Étapes terminées" aria-valuenow={progress.completed.length} aria-valuemax={config.etapes.length}>
                <span className="block h-full bg-teal" style={{ width: `${100 * progress.completed.length / config.etapes.length}%` }} />
              </div>
              <LearningLessonView lesson={active} answer={progress.answers[active.id]} base={base} version={version} onGallery={setGallery}
                onAnswer={answer => chooseAnswer(active, answer)} materialNames={(active.materiel ?? []).map(id => config.materiel.find(m => m.id === id)?.titre ?? id)} />
              <nav className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3" aria-label="Navigation des étapes">
                <button type="button" className={outline} onClick={() => index > 0 && jump(config.etapes[index - 1].id)} disabled={index === 0}><ArrowLeft aria-hidden /> Précédent</button>
                {allDone && index === config.etapes.length - 1 ? (
                  <Link href={rulesHref ?? base + "#consulter"} prefetch={rulesHref ? false : undefined} className={action}>Retour aux règles <ArrowRight aria-hidden /></Link>
                ) : (
                  <button type="button" className={action}
                    disabled={!!active.exercice && !active.exercice.choix.some(c => c.correct && c.id === progress.answers[active.id])}
                    onClick={validateStep}>
                    {index === config.etapes.length - 1 ? "Valider cette étape" : "Étape suivante"} <ArrowRight aria-hidden />
                  </button>
                )}
              </nav>
            </section>
            <details id="learning-mobile-index" className="min-w-0 rounded-xl border bg-card p-3 lg:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">Index des étapes <ChevronDown className="size-4" aria-hidden /></summary>
              <StepIndex config={config} progress={progress} activeId={active.id} jump={jump} />
            </details>
            <aside className="hidden min-w-0 rounded-xl border bg-card p-3 lg:order-first lg:block">
              <h3 className="mb-2 font-heading text-lg font-bold">Index des étapes</h3>
              <StepIndex config={config} progress={progress} activeId={active.id} jump={jump} />
            </aside>
          </div>
        </>
      )}
      <LearningDialog open={materialOpen} onClose={closeMaterial} title="Matériel de cette configuration" wide>
        <MaterialChecklist config={config} checked={progress.checked} base={base} version={version} onToggle={toggleMaterial} onGallery={setGallery} compact />
      </LearningDialog>
      <LearningGallery gallery={gallery} base={base} version={version} onClose={() => setGallery(null)} />
      <LearningDialog open={reset} onClose={() => setReset(false)} title="Recommencer cette configuration ?">
        <p className="text-sm">Les coches, réponses et étapes terminées de cette configuration seront remises à zéro sur cet appareil. Tes autres parcours restent intacts.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={outline} onClick={() => setReset(false)}>Annuler</button>
          <button type="button" className={action} onClick={() => { write(key, JSON.stringify(EMPTY_LEARNING)); setReset(false); focusLearning("#learning-material-title"); }}>Réinitialiser</button>
        </div>
      </LearningDialog>
    </div>
  );
}

function MaterialChecklist({ config, checked, base, version, onToggle, onGallery, compact = false }: {
  config: LearningConfiguration; checked: string[]; base: string; version: string;
  onToggle: (id: string) => void; onGallery: (gallery: GalleryContent) => void; compact?: boolean;
}) {
  const groups = new Map<string, typeof config.materiel>();
  for (const material of config.materiel) groups.set(material.groupe, [...(groups.get(material.groupe) ?? []), material]);
  return (
    <div aria-label="Checklist du matériel" className="min-w-0 space-y-3">
      {!compact ? <LearningMascot state="chercher"><h2 id="learning-material-title" tabIndex={-1} className="scroll-mt-24 font-heading text-2xl font-bold outline-none">Sortons le matériel</h2><p className="mt-1 text-sm text-muted-foreground">Prépare les pièces avant de commencer.</p></LearningMascot> : null}
      {config.materielIntro ? <p className="text-sm leading-relaxed">{config.materielIntro}</p> : null}
      {config.refsMateriel?.length ? <LearningSources refs={config.refsMateriel} /> : null}
      <p aria-live="polite" className="text-sm font-semibold">{checked.length} / {config.materiel.length} groupes prêts</p>
      {[...groups].map(([group, list]) => (
        <section key={group} className="min-w-0 space-y-2">
          <h3 className="font-heading text-lg font-bold">{group}</h3>
          <ul className="min-w-0 divide-y rounded-lg border">
            {list.map(material => (
              <li key={material.id} className="grid min-w-0 grid-cols-[73px_minmax(0,1fr)_44px] items-start gap-2 p-2 min-[360px]:grid-cols-[84px_minmax(0,1fr)_44px] md:grid-cols-[112px_minmax(0,1fr)_44px]">
                <MaterialVisual title={material.titre} visuals={material.visuels} base={base} version={version} onGallery={onGallery} />
                <div className="min-w-0 text-sm leading-snug [overflow-wrap:anywhere]">
                  <p className="font-semibold">{material.titre}</p>
                  <p className="font-bold text-primary">{material.quantite}</p>
                  {material.visuels?.[0] ? <p className="text-[11px] text-muted-foreground">{material.visuels[0].type === "officiel" ? "Extrait officiel" : "Schéma indicatif"} · détails en zoom</p> : null}
                  {material.note ? <p className="mt-1 text-xs text-muted-foreground">{material.note}</p> : null}
                  {JSON.stringify(material.refs) !== JSON.stringify(config.refsMateriel) ? <LearningSources refs={material.refs} /> : null}
                </div>
                <label className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-muted focus-within:outline-2 focus-within:outline-ring">
                  <input type="checkbox" checked={checked.includes(material.id)} onChange={() => onToggle(material.id)}
                    aria-label={`Matériel prêt : ${material.titre}`} className="size-5 accent-primary" />
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function StepIndex({ config, activeId, progress, jump }: { config: LearningConfiguration; activeId: string; progress: LearningProgress; jump: (id: string) => void }) {
  return <ol className="min-w-0 space-y-1">
    {config.etapes.map((step, i) => (
      <li key={step.id}>
        <button type="button" aria-current={activeId === step.id ? "step" : undefined} onClick={() => jump(step.id)}
          className={cn("flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring", activeId === step.id && "bg-accent font-semibold")}>
          <span className="grid size-6 shrink-0 place-items-center rounded-full border text-xs" aria-hidden>
            {progress.completed.includes(step.id) ? <Check className="size-4 text-teal" /> : i + 1}
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{step.titre}<span className="sr-only">{progress.completed.includes(step.id) ? " · terminée" : " · à faire"}</span></span>
        </button>
      </li>
    ))}
  </ol>;
}

function LearningLessonView({ lesson, answer, base, version, onGallery, onAnswer, materialNames }: {
  lesson: LearningLesson; answer?: string; base: string; version: string;
  onGallery: (gallery: GalleryContent) => void; onAnswer: (id: string) => void; materialNames: string[];
}) {
  return (
    <article className="mt-4 min-w-0 space-y-3">
      <LearningMascot><h2 className="font-heading text-2xl font-bold leading-tight [overflow-wrap:anywhere]">{lesson.titre}</h2><p className="mt-1 text-sm leading-relaxed">{lesson.objectif}</p></LearningMascot>
      {lesson.visuels?.length ? <MaterialVisual large title={lesson.titre} visuals={lesson.visuels} base={base} version={version} onGallery={onGallery} /> : null}
      {lesson.visuels?.[0] ? <p className="text-xs text-muted-foreground">{lesson.visuels[0].legende}</p> : null}
      {materialNames.length ? <div className="flex items-start gap-2 rounded-lg border p-2 text-sm"><ClipboardList className="size-4 shrink-0" aria-hidden /><p><strong>À portée : </strong>{materialNames.join(" · ")}</p></div> : null}
      <h3 className="font-semibold">À faire sur la table</h3>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">{lesson.actions.map((line, i) => <li key={i} className="[overflow-wrap:anywhere]">{line}</li>)}</ol>
      {lesson.conseil ? <div className="rounded-lg border border-dashed bg-background p-3 text-sm"><strong>Repère : </strong>{lesson.conseil}</div> : null}
      <LearningSources refs={lesson.refs} />
      {lesson.exercice ? <Exercise key={lesson.id} exercise={lesson.exercice} answer={answer} onAnswer={onAnswer} /> : null}
    </article>
  );
}

function StateTable({ entries, title }: { entries: NonNullable<LearningExercise["etat"]>; title: string }) {
  return <div className="min-w-0 rounded-lg border bg-card p-3"><p className="mb-2 text-xs font-bold uppercase text-muted-foreground">{title}</p>
    <dl className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
      {entries.map((entry, i) => <div key={i} className="min-w-0 [overflow-wrap:anywhere]"><dt className="text-xs text-muted-foreground">{entry.label}</dt><dd className="text-sm font-semibold tabular-nums">{entry.valeur}</dd></div>)}
    </dl>
  </div>;
}

function Exercise({ exercise, answer, onAnswer }: { exercise: LearningExercise; answer?: string; onAnswer: (id: string) => void }) {
  const selected = exercise.choix.find(c => c.id === answer);
  return (
    <section aria-label="Exercice guidé" className="min-w-0 space-y-3 rounded-xl border bg-secondary p-3 sm:p-4">
      <p className="text-xs font-bold uppercase text-muted-foreground">Ai-je compris ?</p>
      <p className="font-semibold [overflow-wrap:anywhere]">{exercise.question}</p>
      {exercise.etat ? <StateTable entries={exercise.etat} title="Situation de départ" /> : null}
      <div className="grid min-w-0 gap-2">
        {exercise.choix.map(choice => <button key={choice.id} type="button" aria-pressed={answer === choice.id}
          className={cn(outline, "w-full justify-start text-left", answer === choice.id && "border-primary bg-accent")}
          onClick={() => onAnswer(choice.id)}>{choice.texte}</button>)}
      </div>
      {selected ? <div role="status" aria-live="polite" className="min-w-0 rounded-lg border bg-card p-3">
        <LearningMascot state={selected.correct ? "reussir" : "verifier"} size={selected.correct ? 96 : 64} animate><p className={cn("flex items-center gap-1 font-bold", selected.correct ? "text-teal" : "text-destructive")}>
          {selected.correct ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}{selected.correct ? "Bien joué !" : "Pas tout à fait"}
        </p><p className="mt-1 text-sm leading-relaxed [overflow-wrap:anywhere]">{selected.retour}</p>
        {selected.correct && exercise.succes?.trim() && exercise.succes.trim() !== selected.retour.trim() ? <p className="mt-1 text-sm">{exercise.succes}</p> : null}</LearningMascot>
        {selected.etatApres ? <div className="mt-3"><StateTable entries={selected.etatApres} title="État après ce choix" /></div> : null}
      </div> : null}
    </section>
  );
}
