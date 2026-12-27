"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { isRoot } from "@/lib/rules-guide/root";
import { Logs, House, Trophy, Trees } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GuideIntroduction, GuideJeu } from "@/lib/validation/rules-guide";
import { GuideText } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";

const CHANGE = "mpg-introduction";
const memory = new Map<string, string>();
type IntroductionProgress = { step: number; answer: number | null };
const EMPTY: IntroductionProgress = { step: 0, answer: null };

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE, callback);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

function decode(raw: string, choices: number) {
  try {
    const saved = JSON.parse(raw) as IntroductionProgress;
    return {
      step: Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= 2 ? saved.step : 0,
      answer: Number.isInteger(saved.answer) && saved.answer != null && saved.answer >= 0 && saved.answer < choices ? saved.answer : null,
    };
  } catch {
    return EMPTY;
  }
}

function write(key: string, progress: IntroductionProgress) {
  const raw = JSON.stringify(progress);
  memory.set(key, raw);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    // La mémoire de la visite prend le relais.
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function GuideIntroductionCard({ jeu, links, guided = false }: { jeu: GuideJeu; links: GuideLinks; guided?: boolean }) {
  const intro = jeu.introduction;
  const key = `mpg-introduction:${links.base}`;
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const progress = decode(raw, intro?.decision.choix.length ?? 0);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (guided) head.current?.focus({ preventScroll: true });
  }, [guided, progress.step]);

  const goal = intro?.objectif ?? jeu.commentGagner ?? jeu.objectif;
  const principle = intro?.principe ?? jeu.principe[0];
  const learnHref = intro ? `${links.base}?griotte=1` : `${links.base}/decouvrir`;

  if (isRoot(jeu) && intro?.exemple.fiche === "marquise-construire" && !guided) {
    return (
      <section className="grid min-w-0 gap-4 rounded-lg border bg-card p-4" aria-labelledby="intro-titre">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold"><Trees aria-hidden />{jeu.nom} · But du jeu</div>
          <h2 id="intro-titre" className="font-heading text-2xl font-extrabold">{intro.titre}</h2>
          <p><GuideText text={intro.objectif} links={links} /></p>
          <p><GuideText text={intro.principe} links={links} /></p>
          <Link className="inline-flex min-h-11 items-center text-sm underline" href={ficheHref(links, intro.fiche)}>Règle complète</Link>
        </div>
        <div className="min-w-0 space-y-3 rounded-lg border bg-ground p-3">
          <h3 className="font-heading text-lg font-bold">{intro.exemple.titre}</h3>
          <details><summary className="min-h-11 cursor-pointer py-2 text-sm underline">Comment utiliser le bois ?</summary><GuideText text={intro.exemple.texte} links={links} /></details>
          <ol className="space-y-2">{intro.exemple.etapes?.map((step, i) => {
            const Icon = [Logs, House, Trophy][i];
            return <li key={i} className="flex items-start gap-2 rounded-md bg-card p-2 text-sm">{Icon && <Icon className="size-5 shrink-0 text-primary" aria-hidden />}<GuideText text={step} links={links} /></li>;
          })}</ol>
          <Decision intro={intro} links={links} selected={progress.answer} onSelect={answer => write(key, { ...progress, answer })} />
          <div className="flex flex-wrap justify-between gap-x-3">
            <RuleLink links={links} id={intro.exemple.fiche} />
            <Link href={learnHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline"><Mascot state="accueillir" size={32} />Apprendre avec Griotte</Link>
          </div>
        </div>
      </section>
    );
  }

  if (!guided || !intro) {
    return (
      <section aria-labelledby="intro-titre" className="space-y-3 rounded-2xl bg-card p-4 shadow-paper sm:p-5">
        {goal || principle ? (
          <div className="space-y-2">
            <h2 id="intro-titre" className="font-heading text-2xl font-extrabold leading-tight">{intro?.titre ?? "Le jeu en bref"}</h2>
            {goal ? <p className="text-[15px] leading-relaxed"><GuideText text={goal} links={links} />{intro ? <> <Link href={ficheHref(links, intro.fiche)} className="font-medium text-primary underline underline-offset-2">Règle complète.</Link></> : null}</p> : null}
            {principle && principle !== goal ? <p className="text-sm leading-relaxed text-muted-foreground"><GuideText text={principle} links={links} /></p> : null}
          </div>
        ) : <h2 id="intro-titre" className="font-heading text-xl font-bold">Découvrir le jeu</h2>}
        <Link href={learnHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4">
          <Mascot state="accueillir" size={32} />
          {intro ? "Apprendre avec Griotte · 3 étapes" : "Apprendre avec Griotte"}
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </Link>
        {intro ? (
          <details className="group border-t pt-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              Voir un exemple concret <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden />
            </summary>
            <div className="space-y-4 pb-2">
              <Example intro={intro} links={links} />
              <Decision intro={intro} links={links} selected={progress.answer} onSelect={(answer) => write(key, { ...progress, answer })} />
            </div>
          </details>
        ) : null}
      </section>
    );
  }

  const titles = ["Comment gagner", "Comment marquer", "Ta première décision"];
  return (
    <section aria-labelledby="griotte-titre" className="mx-auto w-full max-w-2xl space-y-4 rounded-2xl bg-card p-4 shadow-paper sm:p-6">
      <div className="flex items-center gap-3">
        <Mascot state={progress.step === 0 ? "accueillir" : progress.step === 2 ? "verifier" : "expliquer"} size={64} animate />
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Avec Griotte · {progress.step + 1} sur 3</p>
          <h2 id="griotte-titre" tabIndex={-1} ref={head} className="font-heading text-2xl font-extrabold outline-none">{titles[progress.step]}</h2>
        </div>
      </div>
      <div className="flex gap-1.5" role="progressbar" aria-label="Progression de l’initiation" aria-valuemin={0} aria-valuemax={3} aria-valuenow={progress.step + 1}>
        {titles.map((title, index) => <span key={title} className={cn("h-1.5 flex-1 rounded-full", index <= progress.step ? "bg-primary" : "bg-muted")} />)}
      </div>
      <div className="space-y-3">
        {progress.step === 0 ? (
          <>
            <h3 className="font-heading text-xl font-extrabold">{intro.titre}</h3>
            <p className="text-base leading-relaxed"><GuideText text={intro.objectif} links={links} /></p>
            <p className="text-sm leading-relaxed text-muted-foreground"><GuideText text={intro.principe} links={links} /></p>
            <RuleLink links={links} id={intro.fiche} />
          </>
        ) : progress.step === 1 ? <Example intro={intro} links={links} /> : (
          <Decision intro={intro} links={links} selected={progress.answer} onSelect={(answer) => write(key, { ...progress, answer })} />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {progress.step > 0 ? <button type="button" className={cn(buttonVariants({ variant: "outline" }), "min-h-11")} onClick={() => write(key, { ...progress, step: progress.step - 1 })}>Retour</button> : null}
        {progress.step < 2 ? (
          <button type="button" className={cn(buttonVariants(), "min-h-11 flex-1")} onClick={() => write(key, { ...progress, step: progress.step + 1 })}>Continuer <ArrowRight aria-hidden /></button>
        ) : <Link href={`${links.base}#consulter`} className={cn(buttonVariants(), "min-h-11 flex-1")}>Voir les règles <ArrowRight aria-hidden /></Link>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href={`${links.base}#consulter`} className="inline-flex min-h-11 items-center underline underline-offset-4">Passer aux règles</Link>
        <Link href={`${links.base}/decouvrir`} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">Parcours complet</Link>
        {(progress.step > 0 || progress.answer !== null) ? <button type="button" onClick={() => write(key, EMPTY)} className="min-h-11 text-muted-foreground underline underline-offset-4">Recommencer</button> : null}
      </div>
    </section>
  );
}

function RuleLink({ links, id }: { links: GuideLinks; id: string }) {
  return <Link href={ficheHref(links, id)} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline underline-offset-4">Voir la règle <ChevronRight className="size-4" aria-hidden /></Link>;
}

function Example({ intro, links }: { intro: GuideIntroduction; links: GuideLinks }) {
  const { exemple } = intro;
  return (
    <section className="space-y-2">
      <h3 className="font-heading text-lg font-bold">{exemple.titre}</h3>
      <p className="text-[15px] leading-relaxed"><GuideText text={exemple.texte} links={links} /></p>
      {exemple.etapes ? <ol className="flex flex-wrap items-center gap-2 rounded-xl bg-muted p-3 text-sm font-semibold">{exemple.etapes.map((step, index) => <li key={index} className="flex items-center gap-2">{index > 0 ? <ArrowRight className="size-4 text-muted-foreground" aria-hidden /> : null}<GuideText text={step} links={links} /></li>)}</ol> : null}
      <RuleLink links={links} id={exemple.fiche} />
    </section>
  );
}

function Decision({ intro, links, selected, onSelect }: { intro: GuideIntroduction; links: GuideLinks; selected: number | null; onSelect: (index: number) => void }) {
  const { decision } = intro;
  const answer = selected === null ? null : decision.choix[selected];
  return (
    <section className="space-y-2 border-t pt-3">
      <h3 className="font-heading text-lg font-bold">À toi de jouer</h3>
      <p className="text-[15px] font-medium"><GuideText text={decision.question} links={links} /></p>
      <div className="grid grid-cols-2 gap-2">
        {decision.choix.map((choice, index) => <button key={index} type="button" aria-pressed={selected === index} onClick={() => onSelect(index)} className={cn("min-h-12 min-w-0 break-words rounded-lg border px-2.5 py-2 text-base leading-snug font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected === index ? "border-primary bg-muted" : "hover:bg-muted")}>{choice.texte}</button>)}
      </div>
      <p role="status" className={cn("text-sm font-medium", answer?.correct ? "text-teal" : "text-muted-foreground")}>{answer ? <GuideText text={answer.explication} links={links} /> : null}</p>
    </section>
  );
}
