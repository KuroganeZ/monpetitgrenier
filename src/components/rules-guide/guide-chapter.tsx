// Un chapitre du chemin de Griotte, en plein écran : l'intro, les cartes
// (une idée par carte, on glisse ou on touche « J'ai compris »), les
// questions « Ai-je compris ? » s'il y en a, puis la fête de fin.
//
// Client Component : la carte en cours et les réponses vivent ici ; la
// progression est gardée dans le navigateur à chaque carte
// (chemin-progress.ts), pour reprendre là où on s'était arrêté. Une
// question ratée (« Pas tout à fait ») met ses fiches dans « À revoir ».

"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, RotateCcw, X } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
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

export function GuideChapter({
  chapter,
  mainCount,
  next,
  links,
  cheminHref,
  storageKey,
}: {
  chapter: PathChapter;
  /** Nombre de chapitres du jeu de base (« chapitre 2 sur 5 »). */
  mainCount: number;
  next: NextChapter | null;
  links: GuideLinks;
  cheminHref: string;
  storageKey: string;
}) {
  const progress = useCheminProgress(storageKey);
  const saved = progress.chapters[chapter.id];
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [right, setRight] = useState(0);
  const total = chapter.cards.length;
  const ficheIds = chapter.fiches.map((f) => f.id);

  const save = (card: number) =>
    updateCheminProgress(storageKey, (p) => ({
      ...p,
      chapters: {
        ...p.chapters,
        [chapter.id]: { ...(p.chapters[chapter.id] ?? { right: 0, asked: 0, done: false }), card },
      },
    }));

  const goTo = (i: number) => {
    if (i < 0) return;
    if (i >= total) {
      save(total);
      if (chapter.questions.length > 0) {
        setPhase("questions");
        setQIndex(0);
        setRevealed(false);
      } else finish(0);
      return;
    }
    setIndex(i);
    save(i);
  };

  const start = (from: number) => {
    setRight(0);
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
    const score = right + (ok ? 1 : 0);
    setRight(score);
    if (qIndex + 1 < chapter.questions.length) {
      setQIndex(qIndex + 1);
      setRevealed(false);
    } else finish(score);
  };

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

  const kicker = chapter.main
    ? `Chapitre ${chapter.number} sur ${mainCount}`
    : (chapter.module ?? "Pour aller plus loin");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${MASCOT_NAME} — ${chapter.titre}`}
      className={cn(
        "fixed inset-0 z-[70] flex flex-col overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
        phase === "cartes" && "bg-ink text-ink-foreground",
        phase === "questions" && "bg-teal text-white",
        (phase === "intro" || phase === "fin") && "bg-background text-foreground",
      )}
    >
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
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

        {phase === "cartes" ? (
          <>
            <TopBar
              cheminHref={cheminHref}
              label={`${chapter.main ? `Chapitre ${chapter.number} · ` : ""}${chapter.titre}`}
            >
              <div
                role="img"
                aria-label={`Carte ${index + 1} sur ${total}`}
                className="grid gap-1"
                style={{ gridTemplateColumns: `repeat(${Math.min(total, 24)}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: Math.min(total, 24) }, (_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 rounded-full",
                      i <= Math.floor((index * Math.min(total, 24)) / total) ? "bg-mustard-300" : "bg-white/20",
                    )}
                  />
                ))}
              </div>
            </TopBar>
            <SwipeCard
              key={index}
              card={chapter.cards[index]}
              links={links}
              isFirst={index === 0}
              isLast={index === total - 1}
              hasQuestions={chapter.questions.length > 0}
              onPrev={() => goTo(index - 1)}
              onNext={() => goTo(index + 1)}
            />
          </>
        ) : null}

        {phase === "questions" ? (
          <Question
            key={qIndex}
            chapter={chapter}
            qIndex={qIndex}
            revealed={revealed}
            onReveal={() => setRevealed(true)}
            onAnswer={answer}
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
            cheminHref={cheminHref}
            onReplay={() => start(0)}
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
        <Mascot mood="dandy" size={140} />
        <div className="relative rounded-2xl bg-card px-4 py-3 text-left shadow-box">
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
            <li key={f.id} className="flex items-center gap-3 rounded-xl bg-card p-3 shadow-paper">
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

      <div className="flex flex-col gap-1 pt-5">
        <button
          type="button"
          onClick={() => onStart(resumeAt ?? 0)}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
  card,
  links,
  isFirst,
  isLast,
  hasQuestions,
  onPrev,
  onNext,
}: {
  card: PathCard;
  links: GuideLinks;
  isFirst: boolean;
  isLast: boolean;
  hasQuestions: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  const warn = card.kind === "attention";

  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY, horizontal: null };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    // On décide une fois le sens du geste : vertical = on fait défiler.
    if (s.horizontal === null && Math.abs(mx) + Math.abs(my) > 8) {
      s.horizontal = Math.abs(mx) > Math.abs(my);
    }
    if (s.horizontal) setDx(isFirst && mx > 0 ? mx / 3 : mx);
  };
  const onPointerEnd = () => {
    const moved = dx;
    start.current = null;
    setDx(0);
    if (moved < -SWIPE) onNext();
    else if (moved > SWIPE && !isFirst) onPrev();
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
    <div className="relative flex min-h-0 flex-1 flex-col px-4 pt-2">
      <div
        aria-hidden
        className={cn(
          "absolute inset-x-8 top-5 -bottom-1.5 rounded-3xl bg-[#c9bba5]",
          card.fiche.position % 2 ? "rotate-2" : "-rotate-2",
        )}
      />
      <article
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onNext();
          if (e.key === "ArrowLeft" && !isFirst) onPrev();
        }}
        tabIndex={-1}
        style={{
          transform: dx ? `translateX(${dx}px) rotate(${dx / 30}deg)` : undefined,
          touchAction: "pan-y",
        }}
        className={cn(
          "relative flex min-h-[28rem] flex-1 flex-col gap-4 rounded-3xl p-6 shadow-[0_14px_28px_-12px_rgb(0_0_0/0.5)] outline-none select-none",
          !dx && "transition-transform duration-200 motion-reduce:transition-none",
          warn ? "bg-mustard-300 text-ink" : "bg-paper text-paper-foreground",
          "animate-in fade-in slide-in-from-right-4 motion-reduce:animate-none",
        )}
      >
        <header className="flex items-center gap-2.5">
          {card.kind === "texte" ? <Mascot mood="loupe" size={44} /> : null}
          <div className="min-w-0">
            <p className={cn("text-xs font-extrabold tracking-wide uppercase", warn ? "text-mustard-900" : "text-primary")}>
              Fiche {card.fiche.position} sur {card.fiche.count}
              {warn ? ` · ${card.fiche.titre}` : null}
            </p>
            {!warn ? (
              <p className="font-heading text-xl leading-none font-extrabold uppercase [font-stretch:75%]">
                {card.fiche.titre}
              </p>
            ) : null}
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          <CardBody card={card} links={links} />
        </div>

        <div className="flex flex-col gap-2">
          <Link
            href={ficheHref(links, card.fiche.id)}
            className={cn(
              "w-fit text-sm font-semibold underline underline-offset-4",
              warn ? "text-mustard-950/80" : "text-paper-muted",
            )}
          >
            Voir la fiche complète
          </Link>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={isFirst}
              aria-label="Carte précédente"
              className={cn(
                "flex size-14 shrink-0 items-center justify-center rounded-2xl border text-xl font-bold transition disabled:opacity-30",
                warn ? "border-ink/25" : "border-paper-edge",
              )}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={onNext}
              className={cn(
                "flex min-h-14 flex-1 items-center justify-center rounded-2xl text-lg font-extrabold transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                warn ? "bg-ink text-ink-foreground" : "bg-primary text-primary-foreground",
              )}
            >
              {nextLabel}
            </button>
          </div>
        </div>
      </article>
      <p className="px-4 py-4 text-center text-xs opacity-70">Glisse la carte vers la gauche pour avancer</p>
    </div>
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
                      n < card.index && "size-8 bg-teal text-white",
                      n === card.index && "size-11 bg-primary text-xl text-primary-foreground ring-[5px] ring-primary/20",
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
          <p className="text-xs font-extrabold tracking-wide text-teal uppercase">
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

function Question({
  chapter,
  qIndex,
  revealed,
  onReveal,
  onAnswer,
  links,
  cheminHref,
}: {
  chapter: PathChapter;
  qIndex: number;
  revealed: boolean;
  onReveal: () => void;
  onAnswer: (ok: boolean) => void;
  links: GuideLinks;
  cheminHref: string;
}) {
  const q = chapter.questions[qIndex];
  const count = chapter.questions.length;
  const fiche = q.fiches.find((id) => chapter.fiches.some((f) => f.id === id));
  return (
    <>
      <TopBar cheminHref={cheminHref} label={`${chapter.main ? `Chapitre ${chapter.number} · ` : ""}Ai-je compris ?`}>
        <p className="text-sm opacity-85">
          Question {qIndex + 1} sur {count}
        </p>
      </TopBar>
      <div className="flex flex-1 flex-col gap-3 px-4 pt-2 pb-5">
        {!revealed ? (
          <div className="flex items-end gap-2.5">
            <Mascot mood="reflexion" size={80} />
            <p className="relative mb-4 rounded-2xl bg-paper px-3 py-2.5 text-sm leading-snug text-paper-foreground">
              Réfléchis d&apos;abord, puis regarde la réponse. Pas de piège, promis !
            </p>
          </div>
        ) : null}
        <article className="flex flex-1 flex-col gap-4 rounded-3xl bg-paper p-6 text-paper-foreground shadow-[0_14px_28px_-12px_rgb(0_0_0/0.45)]">
          {!revealed ? (
            <>
              <p className="text-xs font-extrabold tracking-wide text-teal uppercase">La question</p>
              <p className="text-2xl leading-snug font-bold">{q.question}</p>
              <div className="mt-auto flex flex-col gap-2.5">
                <div aria-hidden className="rounded-2xl border-2 border-dashed border-paper-edge p-4 text-center text-sm text-paper-muted">
                  La réponse est cachée
                </div>
                <button
                  type="button"
                  onClick={onReveal}
                  className="flex min-h-14 items-center justify-center rounded-2xl bg-teal text-lg font-extrabold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Voir la réponse
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-base leading-snug text-paper-muted">{q.question}</p>
              <div aria-live="polite" className="flex flex-col gap-2 rounded-2xl bg-teal/12 p-4">
                <p className="text-xs font-extrabold tracking-wide text-teal uppercase">La réponse</p>
                <p className="text-2xl leading-tight font-extrabold">{q.reponse}</p>
                {q.explication ? <p className="text-base leading-relaxed">{q.explication}</p> : null}
              </div>
              {fiche ? (
                <Link href={ficheHref(links, fiche)} className="w-fit text-sm font-semibold text-paper-muted underline underline-offset-4">
                  Revoir la fiche « {links.titles[fiche]} »
                </Link>
              ) : null}
              <div className="mt-auto flex flex-col gap-2">
                <p className="text-center font-bold">Et toi, tu avais trouvé ?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onAnswer(true)}
                    className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl bg-teal font-extrabold text-white transition hover:opacity-90"
                  >
                    <Check className="size-5" strokeWidth={3} aria-hidden />
                    Oui, j&apos;avais bon
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnswer(false)}
                    className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-paper-edge font-bold transition hover:bg-paper-tint"
                  >
                    <RotateCcw className="size-5" aria-hidden />
                    Pas tout à fait
                  </button>
                </div>
                <p className="text-center text-xs text-paper-muted">« Pas tout à fait » : la fiche ira dans « À revoir ».</p>
              </div>
            </>
          )}
        </article>
      </div>
    </>
  );
}

function End({
  chapter,
  kicker,
  right,
  next,
  cheminHref,
  onReplay,
}: {
  chapter: PathChapter;
  kicker: string;
  right: number;
  next: NextChapter | null;
  cheminHref: string;
  onReplay: () => void;
}) {
  const asked = chapter.questions.length;
  const confetti = [
    "left-[10%] top-16 h-4 w-2.5 rotate-12 bg-primary",
    "right-[18%] top-12 size-3 rounded-full bg-mustard-300",
    "left-[22%] top-48 h-4 w-2 -rotate-30 bg-teal",
    "right-[12%] top-44 h-4 w-2.5 -rotate-12 bg-primary",
    "right-[35%] top-28 size-2.5 rounded-full bg-teal",
    "left-[14%] top-32 size-3 rotate-45 bg-mustard-300",
  ];
  return (
    <div className="relative flex flex-1 flex-col px-5 pt-7 pb-6">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {confetti.map((c, i) => (
          <span key={i} className={cn("absolute rounded-sm motion-safe:animate-bounce", c)} style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </div>
      <div className="relative flex flex-1 flex-col items-center gap-3 text-center">
        <Mascot mood={asked === 0 || right === asked ? "fete" : "joie"} size={160} />
        <p className="font-heading text-base font-extrabold tracking-wide text-teal uppercase">
          {chapter.main ? `Chapitre ${chapter.number} terminé` : `${kicker} · terminé`}
        </p>
        <h2 className="font-heading text-6xl leading-[0.9] font-black uppercase [font-stretch:62.5%]">Bravo&nbsp;!</h2>
        <p className="text-muted-foreground">Un chapitre de plus sur le chemin.</p>
        <div className={cn("mt-1 grid w-full gap-2", asked ? "grid-cols-2" : "grid-cols-1")}>
          <div className="rounded-xl bg-card p-2.5 shadow-paper">
            <p className="font-heading text-3xl font-extrabold">{chapter.cards.length}</p>
            <p className="text-xs text-muted-foreground">cartes lues</p>
          </div>
          {asked ? (
            <div className="rounded-xl bg-card p-2.5 shadow-paper">
              <p className="font-heading text-3xl font-extrabold text-teal">
                {right}/{asked}
              </p>
              <p className="text-xs text-muted-foreground">bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""}</p>
            </div>
          ) : null}
        </div>
        {next ? (
          <div className="mt-1 w-full rounded-2xl bg-card p-3 text-left shadow-box">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Ensuite</p>
            <p className="font-extrabold">{next.titre}</p>
            <p className="text-xs text-muted-foreground">
              {plural(next.fiches, "fiche")}
              {next.questions ? ` · ${plural(next.questions, "question")}` : null}
            </p>
          </div>
        ) : null}
      </div>
      <div className="relative flex flex-col gap-1 pt-5">
        {next ? (
          <Link
            href={next.href}
            className="flex min-h-14 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground transition hover:opacity-90"
          >
            Chapitre suivant
          </Link>
        ) : (
          <Link
            href={cheminHref}
            className="flex min-h-14 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground transition hover:opacity-90"
          >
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
