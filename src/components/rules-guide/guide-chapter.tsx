// Un chapitre du chemin de Griotte, en plein écran : l'intro, les cartes
// (une idée par carte, on glisse ou on touche « J'ai compris »), les
// questions « Ai-je compris ? » s'il y en a, puis la fête de fin.
//
// Client Component : la carte en cours et les réponses vivent ici ; la
// progression est gardée dans le navigateur à chaque carte
// (chemin-progress.ts), pour reprendre là où on s'était arrêté. Une
// question ratée (« Pas tout à fait ») met ses fiches dans « À revoir ».
//
// Animations (classes chemin-* de globals.css, validées sur le prototype) :
// la carte part en pivotant et la suivante remonte de la pile ; la barre
// se remplit d'un ressort avec une mini-Griotte qui avance ; Griotte saute
// à chaque carte et penche la tête sur « Attention ! » ; la question se
// retourne ; un bandeau de verdict monte du bas (combo à partir de deux
// bonnes réponses d'affilée) ; confettis et compteurs en fin de chapitre.
// Tout est coupé si l'appareil demande moins d'animations.

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, TriangleAlert, BookCheck, Check, X } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { TapMascot } from "@/components/motion/tap-mascot";
import { MOTION_MS, prefersReducedMotion } from "@/components/motion/timing";
import { MASCOT_NAME } from "@/lib/mascot";
import type { PathCard, PathChapter } from "@/lib/rules-guide/path";
import { cn } from "@/lib/utils";
import { GuideText } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";
import { updateCheminProgress, useCheminProgress } from "./chemin-progress";

type Phase = "intro" | "cartes" | "questions" | "fin";

export type NextChapter = { titre: string; href: string; fiches: number; questions: number };

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
/** Au-delà de cette distance (px), un glissé change de carte. */
const SWIPE = 70;
/** Un lancer : au moins ce déplacement, à cette vitesse (px/ms). */
const FLICK_MIN = 24;
const FLICK_VELOCITY = 0.5;
/** Durée de la sortie d'une carte (cf. chemin-card-out). */
const CARD_OUT_MS = MOTION_MS.panel;

/** Un gros bouton à tranche, qui s'enfonce sous le doigt. */
function chunky(tone: "primary" | "ink" | "paper" | "teal" | "teal-dark") {
  const tones = {
    primary: "bg-primary text-primary-foreground [--edge:color-mix(in_oklab,var(--primary)_62%,black)]",
    ink: "bg-ink text-ink-foreground [--edge:black]",
    paper: "bg-paper text-paper-foreground [--edge:color-mix(in_oklab,var(--paper)_80%,black)]",
    teal: "bg-teal text-teal-foreground [--edge:color-mix(in_oklab,var(--teal)_65%,black)]",
    "teal-dark": "bg-[color-mix(in_srgb,var(--club57-light-success)_75%,black)] text-white [--edge:color-mix(in_oklab,var(--teal)_45%,black)]",
  };
  return cn(
    "rounded-2xl font-extrabold shadow-[0_5px_0_var(--edge)] transition-[transform,box-shadow] duration-[var(--motion-press)] motion-reduce:transition-none",
    "motion-safe:active:translate-y-[5px] active:shadow-[0_0_0_var(--edge)]",
    "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-mustard-300 focus-visible:ring-offset-2",
    "disabled:opacity-35 disabled:active:translate-y-0 disabled:active:shadow-[0_5px_0_var(--edge)]",
    tones[tone],
  );
}

export function GuideChapter({
  notebook = false,
  chapter,
  mainCount,
  next,
  links,
  cheminHref,
  storageKey,
  knownRules = null,
}: {
  notebook?: boolean;
  chapter: PathChapter;
  /** Nombre de chapitres du jeu de base (« chapitre 2 sur 5 »). */
  mainCount: number;
  next: NextChapter | null;
  links: GuideLinks;
  cheminHref: string;
  storageKey: string;
  /** Invité d'une soirée : « Je connais les règles », proposé à la fin du chemin. */
  knownRules?: KnownRules | null;
}) {
  const progress = useCheminProgress(storageKey);
  const saved = progress.chapters[chapter.id];
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [hop, setHop] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [verdict, setVerdict] = useState<"ok" | "ko" | null>(null);
  const [right, setRight] = useState(0);
  const [streak, setStreak] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = chapter.cards.length;
  const ficheIds = chapter.fiches.map((f) => f.id);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const save = (card: number) =>
    updateCheminProgress(storageKey, (p) => ({
      ...p,
      chapters: {
        ...p.chapters,
        [chapter.id]: { ...(p.chapters[chapter.id] ?? { right: 0, asked: 0, done: false }), card },
      },
    }));

  const finish = (score: number) => {
    updateCheminProgress(storageKey, (p) => ({
      ...p,
      chapters: {
        ...p.chapters,
        [chapter.id]: { card: total, done: true, right: score, asked: chapter.questions.length },
      },
    }));
    setPhase("fin");
  };

  const goTo = (i: number) => {
    if (i < 0) return;
    if (i >= total) {
      save(total);
      if (chapter.questions.length > 0) {
        setPhase("questions");
        setQIndex(0);
        setRevealed(false);
        setVerdict(null);
      } else finish(0);
      return;
    }
    setIndex(i);
    save(i);
  };

  /** La carte part en pivotant (pendant que la suivante remonte), puis on avance. */
  const advance = () => {
    if (leaving) return;
    setHop((h) => h + 1);
    if (notebook || prefersReducedMotion()) {
      goTo(index + 1);
      return;
    }
    setLeaving(true);
    timer.current = setTimeout(() => {
      setLeaving(false);
      goTo(index + 1);
    }, CARD_OUT_MS);
  };

  const start = (from: number) => {
    setRight(0);
    setStreak(0);
    setPhase("cartes");
    goTo(from);
  };

  const answer = (ok: boolean) => {
    const q = chapter.questions[qIndex];
    const concerned = q.fiches.filter((id) => ficheIds.includes(id));
    updateCheminProgress(storageKey, (p) => ({
      ...p,
      review: ok
        ? p.review.filter((id) => !concerned.includes(id))
        : [...p.review, ...concerned.filter((id) => !p.review.includes(id))],
    }));
    setRight((r) => r + (ok ? 1 : 0));
    setStreak((s) => (ok ? s + 1 : 0));
    setVerdict(ok ? "ok" : "ko");
  };

  const afterVerdict = () => {
    if (qIndex + 1 < chapter.questions.length) {
      setQIndex(qIndex + 1);
      setRevealed(false);
      setVerdict(null);
    } else finish(right);
  };

  const kicker = chapter.main
    ? `Chapitre ${chapter.number} sur ${mainCount}`
    : (chapter.module ?? "Pour aller plus loin");
  const card = chapter.cards[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${MASCOT_NAME} — ${chapter.titre}`}
      className={cn(
        "fixed inset-0 z-[70] flex flex-col overflow-x-hidden overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-colors duration-[var(--motion-panel)] motion-reduce:transition-none",
        phase === "cartes" && "bg-ink text-ink-foreground",
        phase === "questions" && "bg-teal text-teal-foreground",
        (phase === "intro" || phase === "fin") && "bg-background text-foreground",
      )}
    >
      {notebook && (
        <div className="notebook-mast">
          <Mascot mood="joie" size={32} /> Mon Petit Grenier <span>Root</span>
        </div>
      )}
      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col" data-lesson={notebook ? phase : undefined}>
        {phase === "intro" ? (
          <Intro
            chapter={chapter}
            kicker={kicker}
            resumeAt={saved && !saved.done && saved.card > 0 && saved.card < total ? saved.card : null}
            onStart={start}
            cheminHref={cheminHref}
            readHref={chapter.fiches[0] ? ficheHref(links, chapter.fiches[0].id, { parcours: true }) : null}
          />
        ) : null}

        {phase === "cartes" && card ? (
          <>
            {notebook ? (
              <>
                <nav className="lesson-nav">
                  <Link href={cheminHref} aria-label="Quitter le chapitre (ta place est gardée)"><ArrowLeft size={18} aria-hidden /> Quitter</Link>
                  <span>{kicker}</span>
                </nav>
                <div className="lesson-index">
                  <p className="folio-label">Carte {index + 1} sur {total}</p>
                  <p>{chapter.titre}</p>
                  <div className="lesson-meter" aria-hidden>
                    {chapter.cards.map((_, n) => <span key={n} data-read={n <= index} />)}
                  </div>
                  <div className="woodcut" aria-hidden />
                </div>
              </>
            ) : <TopBar
              cheminHref={cheminHref}
              label={`${chapter.main ? `Chapitre ${chapter.number} · ` : ""}${chapter.titre}`}
            >
              <ProgressBar index={index} total={total} />
            </TopBar>}
            <div className="lesson-body relative flex min-h-0 flex-1 flex-col px-4 pt-2">
              <div
                aria-hidden
                data-rise={leaving}
                className="chemin-under absolute inset-x-4 top-2 bottom-0 rounded-3xl bg-[#c9bba5]"
              />
              <SwipeCard
                notebook={notebook}
                key={index}
                card={card}
                links={links}
                leaving={leaving}
                isFirst={index === 0}
                isLast={index === total - 1}
                hasQuestions={chapter.questions.length > 0}
                onPrev={() => !leaving && goTo(index - 1)}
                onNext={advance}
              />
            </div>
            <div className="flex items-end gap-2.5 px-4 pt-3 pb-4">
              {!notebook && <span key={hop} className={cn(hop > 0 && "chemin-hop", "inline-flex")}>
                <span className={cn("inline-flex", card.kind === "attention" && "chemin-tilt")}>
                  <Mascot mood={card.kind === "attention" ? "reflexion" : "loupe"} size={56} />
                </span>
              </span>}
              <p className="mb-2 text-xs opacity-70">
                {card.kind === "attention" ? "Celle-là, on la retient !" : "Glisse la carte vers la gauche pour avancer"}
              </p>
            </div>
          </>
        ) : null}

        {phase === "questions" ? (
          <Question
            chapter={chapter}
            qIndex={qIndex}
            revealed={revealed}
            verdict={verdict}
            streak={streak}
            onReveal={() => setRevealed(true)}
            onAnswer={answer}
            onContinue={afterVerdict}
            links={links}
            cheminHref={cheminHref}
          />
        ) : null}

        {phase === "fin" ? (
          <End
            chapter={chapter}
            kicker={kicker}
            right={right}
            next={next}
            cheminHref={`${cheminHref}?fini=${chapter.id}`}
            onReplay={() => start(0)}
            knownRules={!next && chapter.main ? knownRules : null}
          />
        ) : null}
      </div>
    </div>
  );
}

function TopBar({
  cheminHref,
  label,
  children,
}: {
  cheminHref: string;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 pt-4 pb-2.5">
      <Link
        href={cheminHref}
        aria-label="Quitter le chapitre (ta place est gardée)"
        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10 transition hover:bg-white/20"
      >
        <X className="size-5" aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 truncate text-xs font-bold tracking-wide uppercase opacity-80">{label}</p>
        {children}
      </div>
    </div>
  );
}

/**
 * La barre du chapitre : un segment par carte (24 au plus), le segment de
 * la carte en cours se remplit d'un ressort, et une mini-Griotte avance
 * dessus.
 */
function ProgressBar({ index, total }: { index: number; total: number }) {
  const count = Math.min(total, 24);
  const current = Math.floor((index * count) / total);
  return (
    <div role="img" aria-label={`Carte ${index + 1} sur ${total}`} className="relative pt-5">
      <span
        aria-hidden
        className="absolute top-0 transition-[left] duration-[var(--motion-menu)] ease-spring motion-reduce:transition-none"
        style={{ left: `calc(${((current + 0.5) / count) * 100}% - 11px)` }}
      >
        <span key={index} className="chemin-hop inline-flex">
          <Mascot mood="course" size={22} />
        </span>
      </span>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i === current ? `c-${index}` : i}
            className={cn(
              "relative h-1.5 overflow-hidden rounded-full bg-white/20",
              i === current && "chemin-seg-fill",
            )}
          >
            <span className={cn("absolute inset-0 rounded-full bg-mustard-300", i > current && "scale-x-0")} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Intro({
  chapter,
  kicker,
  resumeAt,
  onStart,
  cheminHref,
  readHref,
}: {
  chapter: PathChapter;
  kicker: string;
  resumeAt: number | null;
  onStart: (from: number) => void;
  cheminHref: string;
  readHref: string | null;
}) {
  const q = chapter.questions.length;
  return (
    <div className="flex flex-1 flex-col px-5 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <Link
          href={cheminHref}
          aria-label="Retour au chemin"
          className="flex size-11 items-center justify-center rounded-xl bg-muted transition hover:bg-muted/70"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{kicker}</span>
        <span className="size-11" />
      </div>

      <div className="flex flex-1 flex-col items-center gap-3 pt-2 text-center">
        <span className="chemin-jump inline-flex">
          <TapMascot moods={["dandy", "joie", "determinee", "magicienne", "cool"]} size={140} />
        </span>
        <div className="animate-pop relative rounded-2xl bg-card px-4 py-3 text-left shadow-box [animation-delay:350ms]">
          <span aria-hidden className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 bg-card" />
          <p className="relative text-[15px] leading-snug">
            Au programme : <strong>{plural(chapter.fiches.length, "fiche")}</strong>, une idée par carte.{" "}
            {q > 0 ? (
              <>
                Prends ton temps, je te pose <strong>{q > 1 ? `${q} questions` : "une question"}</strong> à la fin !
              </>
            ) : (
              "Prends ton temps !"
            )}
          </p>
        </div>
        <h2 className="mt-2 font-heading text-5xl leading-[0.9] font-black uppercase [font-stretch:62.5%] [text-wrap:balance]">
          {chapter.titre}
        </h2>
        <p className="text-sm text-muted-foreground">
          {plural(chapter.cards.length, "carte")}
          {q ? ` · ${plural(q, "question")}` : null} · environ {chapter.minutes} min
        </p>
        <ol className="mt-1 flex w-full flex-col gap-2 text-left">
          {chapter.fiches.map((f, i) => (
            <li
              key={f.id}
              className="animate-fade-up flex items-center gap-3 rounded-xl bg-card p-3 shadow-paper"
              style={{ animationDelay: `${Math.min(i * 15, 60)}ms` }}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mustard-100 font-heading text-base font-extrabold text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{f.titre}</span>
                <span className="text-xs text-muted-foreground">{plural(f.cards, "carte")}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col gap-2 pt-5">
        <button
          type="button"
          onClick={() => onStart(resumeAt ?? 0)}
          className={cn(chunky("primary"), "flex min-h-14 items-center justify-center text-lg")}
        >
          {resumeAt !== null ? `Reprendre · carte ${resumeAt + 1}` : "C'est parti !"}
        </button>
        {resumeAt !== null ? (
          <button
            type="button"
            onClick={() => onStart(0)}
            className="min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Reprendre depuis le début
          </button>
        ) : readHref ? (
          <Link
            href={readHref}
            className="flex min-h-11 items-center justify-center text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Lire les fiches entières plutôt
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Une carte, à glisser du doigt (ou les boutons, ou le clavier). */
function SwipeCard({
  notebook,
  card,
  links,
  leaving,
  isFirst,
  isLast,
  hasQuestions,
  onPrev,
  onNext,
}: {
  notebook: boolean;
  card: PathCard;
  links: GuideLinks;
  leaving: boolean;
  isFirst: boolean;
  isLast: boolean;
  hasQuestions: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const [dx, setDx] = useState(0);
  // Pendant le geste, la carte colle au doigt (pas de transition).
  const [dragging, setDragging] = useState(false);
  // Dès le premier glissé, l'entrée laisse la main au doigt. Elle ne se
  // rejoue pas lorsque le déplacement revient à zéro après annulation.
  const [hasDragged, setHasDragged] = useState(false);
  // Le geste en cours, et ses deux derniers points : de quoi mesurer l'élan
  // au moment où on lâche (un lancer rapide passe la carte, même court).
  const start = useRef<{
    pointerId: number;
    x: number;
    y: number;
    horizontal: boolean | null;
    last: { x: number; t: number };
    prev: { x: number; t: number };
  } | null>(null);
  const warn = card.kind === "attention";

  const resetSwipe = () => {
    start.current = null;
    setDragging(false);
    setDx(0);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // Un deuxième doigt annule le balayage, même si le navigateur n'a
    // pas encore envoyé pointercancel pour le geste de pincement.
    if (!e.isPrimary) {
      resetSwipe();
      return;
    }
    if (!leaving && e.button === 0) {
      const p = { x: e.clientX, t: e.timeStamp };
      start.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, horizontal: null, last: p, prev: p };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    // On décide une fois le sens du geste : vertical = on fait défiler.
    if (s.horizontal === null && Math.abs(mx) + Math.abs(my) > 8) {
      s.horizontal = Math.abs(mx) > Math.abs(my);
      if (s.horizontal) {
        setDragging(true);
        setHasDragged(true);
      }
    }
    s.prev = s.last;
    s.last = { x: e.clientX, t: e.timeStamp };
    if (s.horizontal) setDx(isFirst && mx > 0 ? mx / 3 : mx);
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const moved = dx;
    start.current = null;
    setDragging(false);
    // L'élan au lâcher, en px/ms : un lancer franc compte comme un glisser long.
    const dt = s.last.t - s.prev.t;
    const velocity = dt > 0 ? (s.last.x - s.prev.x) / dt : 0;
    const flick = Math.abs(moved) > FLICK_MIN && Math.abs(velocity) > FLICK_VELOCITY;
    if (moved < -SWIPE || (flick && velocity < 0)) onNext();
    else {
      setDx(0);
      if ((moved > SWIPE || (flick && velocity > 0)) && !isFirst) onPrev();
    }
  };


  const nextLabel = isLast
    ? hasQuestions
      ? "Noté ! À la question"
      : "Terminer le chapitre"
    : warn
      ? "Noté !"
      : card.kind === "etape" && card.index < card.total
        ? "Étape suivante"
        : "J'ai compris";

  return (
    <article
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={resetSwipe}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onNext();
        if (e.key === "ArrowLeft" && !isFirst) onPrev();
      }}
      tabIndex={-1}
      style={
        {
          transform: dx && !leaving ? `translateX(${dx}px) rotate(${dx / 25}deg)` : undefined,
          // Lâchée trop tôt, la carte revient en place avec un rebond
          // (pendant le geste, elle colle au doigt).
          transition: dragging || leaving ? undefined : "transform var(--motion-panel) var(--ease-glide)",
          touchAction: "pan-y pinch-zoom",
          "--dx": `${dx}px`,
          "--rot": `${dx / 25}deg`,
        } as React.CSSProperties
      }
      data-reading-paper={warn ? "warning" : "card"}
      className={cn(
        "relative flex min-h-[28rem] flex-1 flex-col gap-4 rounded-3xl p-6 shadow-[0_14px_28px_-12px_rgb(0_0_0/0.5)] outline-none select-none",
        leaving ? "chemin-card-out" : hasDragged ? undefined : warn ? "chemin-card-in-warn" : "chemin-card-in",
        warn ? "bg-mustard-300 text-ink" : "bg-paper text-paper-foreground",
      )}
    >
      {notebook ? (
        <header className="lesson-byline">
          <Mascot mood={warn ? "surprise" : "loupe"} size={64} />
          <div>
            <p className="folio-label">Griotte · Fiche {card.fiche.position} sur {card.fiche.count}</p>
            <h2>{card.fiche.titre}</h2>
          </div>
        </header>
      ) : <header className="flex items-center gap-2.5">
        {card.kind === "texte" ? <Mascot mood="loupe" size={44} /> : null}
        <div className="min-w-0">
          <p className={cn("text-xs font-extrabold tracking-wide uppercase", warn ? "text-mustard-900" : "text-paper-accent")}>
            Fiche {card.fiche.position} sur {card.fiche.count}
            {warn ? ` · ${card.fiche.titre}` : null}
          </p>
          {!warn ? (
            <p className="font-heading text-xl leading-none font-extrabold uppercase [font-stretch:75%]">
              {card.fiche.titre}
            </p>
          ) : null}
        </div>
      </header>}

      <div className="lesson-prose flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto select-text">
        {notebook && card.kind === "attention" ? (
          <>
            <p className="lesson-alert"><TriangleAlert size={18} aria-hidden /> Attention !</p>
            <p><GuideText text={card.text} links={links} /></p>
          </>
        ) : <CardBody card={card} links={links} />}
      </div>

      <div className="flex flex-col gap-3">
        <Link
          href={ficheHref(links, card.fiche.id)}
          className={cn(
            "w-fit text-sm font-semibold underline underline-offset-4",
            warn ? "text-mustard-950/80" : "text-paper-muted",
          )}
        >
          {notebook && <BookOpen size={18} aria-hidden />} Voir la fiche complète
        </Link>
        <div className="flex gap-2.5 pb-1">
          <button
            type="button"
            onClick={onPrev}
            disabled={isFirst}
            aria-label="Carte précédente"
            className={cn(chunky("paper"), "flex size-14 shrink-0 items-center justify-center text-xl")}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={onNext}
            className={cn(chunky(warn || isLast ? "ink" : "primary"), "flex min-h-14 flex-1 items-center justify-center text-lg")}
          >
            {nextLabel}{notebook && <ArrowRight size={18} aria-hidden />}
          </button>
        </div>
      </div>
    </article>
  );
}

function CardBody({ card, links }: { card: PathCard; links: GuideLinks }) {
  switch (card.kind) {
    case "texte":
      return (
        <>
          <p className="text-[22px] leading-snug">
            <GuideText text={card.lead} links={links} />
          </p>
          {card.rest ? (
            <p className="text-lg leading-relaxed text-paper-muted">
              <GuideText text={card.rest} links={links} />
            </p>
          ) : null}
        </>
      );
    case "liste":
      return (
        <ul className="flex flex-col gap-3">
          {card.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-[17px] leading-snug">
              <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
              <span>
                <GuideText text={item} links={links} />
              </span>
            </li>
          ))}
        </ul>
      );
    case "etape":
      return (
        <>
          <ol aria-label={`Étape ${card.index} sur ${card.total}`} className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: card.total }, (_, i) => {
              const n = i + 1;
              return (
                <li key={n} aria-current={n === card.index ? "step" : undefined} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex items-center justify-center rounded-full font-heading font-extrabold",
                      n < card.index && "size-8 bg-teal text-teal-foreground",
                      n === card.index && "animate-pop size-11 bg-primary text-xl text-primary-foreground ring-[5px] ring-primary/20",
                      n > card.index && "size-8 border-[3px] border-paper-edge text-paper-muted",
                    )}
                  >
                    {n}
                  </span>
                  {n < card.total ? (
                    <span aria-hidden className={cn("h-[3px] w-5 rounded-full", n < card.index ? "bg-teal" : "bg-paper-edge")} />
                  ) : null}
                </li>
              );
            })}
          </ol>
          {card.previous ? (
            <p className="border-l-[3px] border-paper-edge pl-2.5 text-sm leading-snug text-paper-muted">
              Avant : <GuideText text={card.previous} links={links} />
            </p>
          ) : null}
          {card.label ? <p className="font-heading text-2xl font-extrabold uppercase">{card.label}</p> : null}
          <p className="text-[22px] leading-snug">
            <GuideText text={card.text} links={links} />
          </p>
        </>
      );
    case "attention":
      return (
        <>
          <div className="flex items-center gap-3">
            <Mascot mood="reflexion" size={68} />
            <p className="font-heading text-5xl leading-none font-black uppercase [font-stretch:62.5%]">
              Attention&nbsp;!
            </p>
          </div>
          <p className="text-xl leading-snug">
            <GuideText text={card.text} links={links} />
          </p>
        </>
      );
    case "exemple":
      return (
        <>
          <p className="text-xs font-extrabold tracking-wide text-paper-success uppercase">
            {card.fromRulebook ? "Exemple du livret" : "Exemple"}
          </p>
          {card.paragraphs.map((p, i) => (
            <p key={i} className="text-lg leading-relaxed">
              <GuideText text={p} links={links} />
            </p>
          ))}
        </>
      );
    case "tableau":
      return (
        <div className="overflow-x-auto rounded-xl border border-paper-edge">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-paper-tint">
              <tr>
                {card.head.map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 font-semibold">
                    <GuideText text={h} links={links} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-edge">
              {card.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="px-3 py-2">
                      <GuideText text={cell} links={links} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** Une petite flamme pour le combo. */
function Flame({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2c1 3.5-1.5 5-1.5 8a2.5 2.5 0 0 0 5 0c0-1.2-.4-2.1-.9-2.9C17.4 8.6 19 11 19 14a7 7 0 0 1-14 0c0-4.2 3.6-6.6 7-12z" />
    </svg>
  );
}

function Question({
  chapter,
  qIndex,
  revealed,
  verdict,
  streak,
  onReveal,
  onAnswer,
  onContinue,
  links,
  cheminHref,
}: {
  chapter: PathChapter;
  qIndex: number;
  revealed: boolean;
  verdict: "ok" | "ko" | null;
  streak: number;
  onReveal: () => void;
  onAnswer: (ok: boolean) => void;
  onContinue: () => void;
  links: GuideLinks;
  cheminHref: string;
}) {
  const q = chapter.questions[qIndex];
  const count = chapter.questions.length;
  const fiche = q.fiches.find((id) => chapter.fiches.some((f) => f.id === id));
  const isLast = qIndex + 1 >= count;
  const combo = verdict === "ok" && streak >= 2;
  return (
    <>
      <TopBar cheminHref={cheminHref} label={`${chapter.main ? `Chapitre ${chapter.number} · ` : ""}Ai-je compris ?`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm opacity-85">
            Question {qIndex + 1} sur {count}
          </p>
          {streak >= 2 && !verdict ? (
            <span className="animate-pop inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-extrabold">
              <Flame className="size-3.5 text-mustard-300" />
              {streak} d&apos;affilée
            </span>
          ) : null}
        </div>
      </TopBar>

      <div className="chemin-flip-scene flex min-h-0 flex-1 flex-col px-4 pt-2">
        <div key={qIndex} data-flipped={revealed} className="chemin-flip animate-pop relative min-h-[26rem] flex-1">
          <article
            aria-hidden={revealed}
            data-reading-paper="card"
            className="chemin-face absolute inset-0 flex flex-col gap-4 rounded-3xl bg-paper p-6 text-paper-foreground shadow-[0_14px_28px_-12px_rgb(0_0_0/0.45)]"
          >
            <p className="text-xs font-extrabold tracking-wide text-paper-success uppercase">La question</p>
            <p className="text-2xl leading-snug font-bold select-text">{q.question}</p>
            <div className="mt-auto flex flex-col items-center gap-2">
              <Mascot mood="reflexion" size={104} />
              <p className="text-center text-sm text-paper-muted">Réfléchis, puis retourne la carte.</p>
            </div>
          </article>
          <article
            aria-hidden={!revealed}
            data-reading-paper="card"
            className="chemin-face chemin-face-back absolute inset-0 flex flex-col gap-4 overflow-y-auto rounded-3xl bg-paper p-6 text-paper-foreground shadow-[0_14px_28px_-12px_rgb(0_0_0/0.45)]"
          >
            {/* Le dos n'est rempli qu'une fois retourné : la réponse n'est pas
                lisible avant (lecteur d'écran, recherche dans la page). */}
            {revealed ? (
              <>
            <p className="text-base leading-snug text-paper-muted">{q.question}</p>
            <div aria-live="polite" className="flex flex-col gap-2 rounded-2xl bg-paper-success/12 p-4 select-text">
              <p className="text-xs font-extrabold tracking-wide text-paper-success uppercase">La réponse</p>
              <p className="text-2xl leading-tight font-extrabold">{q.reponse}</p>
              {q.explication ? <p className="text-base leading-relaxed">{q.explication}</p> : null}
            </div>
            {fiche ? (
              <Link href={ficheHref(links, fiche)} className="w-fit text-sm font-semibold text-paper-muted underline underline-offset-4">
                Revoir la fiche « {links.titles[fiche]} »
              </Link>
            ) : null}
            <p className="mt-auto text-center font-bold">Et toi, tu avais trouvé ?</p>
              </>
            ) : null}
          </article>
        </div>
      </div>

      <div className="px-4 pt-4 pb-6">
        {!revealed ? (
          <button type="button" onClick={onReveal} className={cn(chunky("paper"), "flex min-h-14 w-full items-center justify-center text-lg text-paper-success")}>
            Retourner la carte
          </button>
        ) : (
          <div className="animate-pop grid grid-cols-2 gap-2.5 [animation-delay:450ms]">
            <button type="button" onClick={() => onAnswer(true)} disabled={verdict !== null} className={cn(chunky("paper"), "min-h-16 text-paper-success")}>
              Oui, j&apos;avais bon
            </button>
            <button type="button" onClick={() => onAnswer(false)} disabled={verdict !== null} className={cn(chunky("teal-dark"), "min-h-16")}>
              Pas tout à fait
            </button>
          </div>
        )}
      </div>

      {verdict ? (
        <>
          <div aria-hidden className="chemin-veil fixed inset-0 z-[71] bg-[rgb(14_33_50/0.35)]" />
          <div
            role="status"
            className={cn(
              "chemin-sheet fixed inset-x-0 bottom-0 z-[72] mx-auto flex max-w-lg flex-col gap-3.5 rounded-t-[26px] px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
              verdict === "ok" ? "bg-teal text-teal-foreground" : "bg-mustard-300 text-ink",
            )}
          >
            {combo ? (
              <div className="chemin-combo flex items-center gap-2 self-center rounded-full bg-paper px-4 py-2 text-paper-accent shadow-box">
                <Flame className="chemin-flame size-6 text-[#d9772b]" />
                <span className="font-heading text-xl font-extrabold uppercase">{streak} d&apos;affilée !</span>
              </div>
            ) : null}
            <div className="flex items-center gap-3">
              <span className="animate-pop inline-flex">
                <Mascot mood={verdict === "ok" ? "joie" : "reflexion"} size={76} />
              </span>
              <div className="min-w-0">
                <p className="font-heading text-4xl leading-[0.95] font-black uppercase [font-stretch:62.5%]">
                  {verdict === "ok" ? (combo ? "Combo !" : "Bien vu !") : "Pas grave !"}
                </p>
                <p className="mt-1 text-[15px] leading-snug">
                  {verdict === "ok"
                    ? combo
                      ? "Tu enchaînes les bonnes réponses."
                      : "C'est exactement ça."
                    : "On la reverra ensemble : la fiche va dans « À revoir »."}
                </p>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={onContinue}
              className={cn(chunky(verdict === "ok" ? "paper" : "ink"), "min-h-14 text-lg", verdict === "ok" && "text-paper-success")}
            >
              {isLast ? "Terminer le chapitre" : "Question suivante"}
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}

const CONFETTI_COLORS = ["#b8402f", "#f3cd73", "#267a75", "#d9772b", "#3a6ea5"];
const CONFETTI = Array.from({ length: 16 }, (_, k) => {
  const angle = (k / 16) * Math.PI * 2;
  const dist = 120 + (k % 4) * 30;
  return {
    color: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
    dx: `${Math.round(Math.cos(angle) * dist)}px`,
    dy: `${Math.round(Math.sin(angle) * dist - 40)}px`,
    r: `${(k % 2 ? 1 : -1) * (180 + k * 25)}deg`,
    delay: `${(k % 5) * 15}ms`,
    round: k % 3 === 0,
  };
});

/**
 * Invité d'une soirée, au bout du chemin : le dire à l'hôte coche « Je
 * connais les règles » pour ce jeu (même action que sur la page de la
 * soirée), et l'hôte le voit dans « Connu de… ».
 */
export type KnownRules = {
  known: boolean;
  toggle: () => Promise<{ ok: true; known: boolean } | { ok: false; error: string }>;
};

export function KnownRulesButton({ knownRules }: { knownRules: KnownRules }) {
  const [known, setKnown] = useState(knownRules.known);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (known) {
    return (
      <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-sapin-700 dark:text-sapin-300">
        <Check className="size-4" aria-hidden />
        L&apos;hôte sait que tu connais les règles.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await knownRules.toggle();
          setPending(false);
          if (result.ok) setKnown(result.known);
          else setError(result.error);
        }}
        className={cn(chunky("teal"), "flex min-h-12 items-center justify-center gap-2")}
      >
        <BookCheck className="size-5" aria-hidden />
        Dire à l&apos;hôte que je connais les règles
      </button>
      {error ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function End({
  chapter,
  kicker,
  right,
  next,
  cheminHref,
  onReplay,
  knownRules,
}: {
  chapter: PathChapter;
  kicker: string;
  right: number;
  next: NextChapter | null;
  cheminHref: string;
  onReplay: () => void;
  knownRules: KnownRules | null;
}) {
  const asked = chapter.questions.length;
  const cards = chapter.cards.length;
  const good = right;
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden px-5 pt-7 pb-6">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className={cn("chemin-confetti", c.round ? "rounded-full" : "rounded-[3px]")}
            style={
              {
                backgroundColor: c.color,
                animationDelay: c.delay,
                "--dx": c.dx,
                "--dy": c.dy,
                "--r": c.r,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="relative flex flex-1 flex-col items-center gap-3 text-center">
        <span className="chemin-jump inline-flex">
          <Mascot mood={asked === 0 || right === asked ? "fete" : "joie"} size={160} />
        </span>
        <p className="animate-pop font-heading text-base font-extrabold tracking-wide text-teal uppercase">
          {chapter.main ? `Chapitre ${chapter.number} terminé` : `${kicker} · terminé`}
        </p>
        <h2 className="animate-pop font-heading text-6xl leading-[0.9] font-black uppercase [font-stretch:62.5%]">
          Bravo&nbsp;!
        </h2>
        <p className="animate-fade-up text-muted-foreground">Un chapitre de plus sur le chemin.</p>
        <div className={cn("mt-1 grid w-full gap-2", asked ? "grid-cols-2" : "grid-cols-1")}>
          <div className="animate-pop rounded-xl bg-card p-2.5 shadow-paper">
            <p className="font-heading text-3xl font-extrabold tabular-nums">{cards}</p>
            <p className="text-xs text-muted-foreground">cartes lues</p>
          </div>
          {asked ? (
            <div className="animate-pop rounded-xl bg-card p-2.5 shadow-paper">
              <p className="font-heading text-3xl font-extrabold text-teal tabular-nums">
                {good}/{asked}
              </p>
              <p className="text-xs text-muted-foreground">bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""}</p>
            </div>
          ) : null}
        </div>
        {next ? (
          <div className="animate-fade-up mt-1 w-full rounded-2xl bg-card p-3 text-left shadow-box">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Ensuite</p>
            <p className="font-extrabold">{next.titre}</p>
            <p className="text-xs text-muted-foreground">
              {plural(next.fiches, "fiche")}
              {next.questions ? ` · ${plural(next.questions, "question")}` : null}
            </p>
          </div>
        ) : null}
      </div>
      <div className="relative flex flex-col gap-2 pt-5">
        {knownRules ? <KnownRulesButton knownRules={knownRules} /> : null}
        {next ? (
          <Link href={next.href} className={cn(chunky("primary"), "flex min-h-14 items-center justify-center text-lg")}>
            Chapitre suivant
          </Link>
        ) : (
          <Link href={cheminHref} className={cn(chunky("primary"), "flex min-h-14 items-center justify-center text-lg")}>
            Retour au chemin
          </Link>
        )}
        <div className="grid grid-cols-2 gap-1">
          {next ? (
            <Link href={cheminHref} className="flex min-h-11 items-center justify-center text-sm font-semibold text-muted-foreground hover:text-foreground">
              Retour au chemin
            </Link>
          ) : (
            <span />
          )}
          <button type="button" onClick={onReplay} className="min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground">
            Revoir les cartes
          </button>
        </div>
      </div>
    </div>
  );
}
