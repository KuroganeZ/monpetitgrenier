// Le bot de règles, dans l'onglet « Règles » d'un jeu. Il a le visage de
// Griotte, la mascotte (cf. lib/mascot.ts) : une humeur par état — elle
// cherche à la loupe pendant qu'elle lit, montre du doigt quand c'est dans
// le livret, réfléchit quand ça en sort, s'affole en cas d'erreur.
//
// Une discussion où
// l'on pose ses questions en cours de partie. Il lit d'abord le guide des
// règles, puis les livrets (PDF)
// s'ils ne suffisent pas, en citant sa source.
// Si le jeu a une vidéo de règles, on peut la lui faire regarder aussi,
// le temps d'une question (case à cocher : c'est plus lent et coûteux) ;
// sans livret, il n'a qu'elle.
//
// La réponse s'écrit sous nos yeux (route /library/[id]/bot, texte au fil
// de l'eau). Ses citations sont des liens : « p. 12 » ouvre le livret à la
// page 12, « 4:32 » la vidéo au bon moment — on vérifie d'un toucher.
//
// La discussion vit dans la page et s'efface en quittant la fiche
// (cf. lib/rules-bot.ts, server/rules-bot.ts).

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Mascot } from "@/components/shared/mascot";
import { TapMascot } from "@/components/motion/tap-mascot";
import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { INSTANT, POP_SPRING } from "@/components/motion/springs";
import { botAnswerMood, MASCOT_NAME } from "@/lib/mascot";
import {
  BOT_MAX_QUESTION,
  BOT_NOT_IN_GUIDE,
  botUsageLabel,
  linkCitations,
  type BotTurn,
  type BotUsage,
} from "@/lib/rules-bot";
import { cn } from "@/lib/utils";

type Props = {
  gameId: string;
  gameName: string;
  /** Les livrets du jeu : pour ouvrir une citation à la bonne page. */
  rulebooks: { title: string; href: string }[];
  /** La vidéo de règles que le bot peut regarder, ou null. */
  videoUrl: string | null;
  /** Le jeu a un guide des règles : Griotte peut répondre d'après lui. */
  hasGuide: boolean;
  /** Où ajouter un livret, quand le jeu n'en a pas. */
  addRulebookHref: string;
  /** Ce que le bot a consommé aujourd'hui. */
  usage: BotUsage;
};

const EXAMPLES = ["Comment on met en place ?", "Que fait-on à son tour ?", "Comment compte-t-on les points ?"];

export function RulesBot({
  gameId,
  gameName,
  rulebooks,
  videoUrl,
  addRulebookHref,
  hasGuide,
  usage,
}: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const hasRulebook = rulebooks.length > 0;
  const hasVideo = videoUrl !== null;
  const [turns, setTurns] = useState<BotTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Sans livret, la vidéo est la seule source : jointe d'office.
  const [withVideo, setWithVideo] = useState(false);
  // Sans livret ni guide, la vidéo est la seule source : jointe d'office.
  const useVideo = hasVideo && (withVideo || (!hasRulebook && !hasGuide));
  // La question en cours regarde-t-elle la vidéo ? (la case est déjà décochée)
  const [watching, setWatching] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const endRef = useRef<HTMLDivElement>(null);

  // La dernière réponse reste sous les yeux.
  useEffect(() => {
    if (turns.length > 0) endRef.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [turns, pending]);

  /**
   * Pose une question. `withRulebook` : la reposer en cherchant dans le
   * livret, après un « pas dans le guide » (sa réponse est alors remplacée :
   * `history` repart d'avant la question).
   */
  async function ask(text: string, opts: { history?: BotTurn[]; withRulebook?: boolean } = {}) {
    const q = text.trim();
    if (q.length < 2 || pending || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const history = opts.history ?? turns;
    setTurns([...history, { role: "user", text: q }]);
    setQuestion("");
    setError(null);
    setPending(true);
    // La vidéo coûte cher en quota : elle ne vaut que pour cette question.
    setWatching(useVideo);
    setWithVideo(false);

    /** La question revient dans le champ : rien à retaper. */
    const giveUp = (message: string) => {
      setTurns(history);
      setQuestion(q);
      setError(message);
    };

    try {
      const response = await fetch(`/library/${gameId}/bot`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          history,
          withVideo: useVideo,
          withRulebook: opts.withRulebook ?? false,
        }),
      });
      // Un refus revient en JSON ; une réponse, en texte au fil de l'eau.
      if (response.headers.get("content-type")?.includes("application/json")) {
        const refusal = (await response.json()) as { error?: string };
        giveUp(refusal.error ?? "Le bot est injoignable pour l'instant.");
        return;
      }
      if (!response.ok || !response.body) {
        giveUp("Le bot est injoignable pour l'instant.");
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const soFar = answer;
        setTurns([...history, { role: "user", text: q }, { role: "bot", text: soFar }]);
      }
      if (!answer.trim()) giveUp("Le bot n'a pas su répondre. Reformule ta question.");
    } catch {
      giveUp(controller.signal.aborted
        ? "Lecture interrompue. Tu peux modifier ta question."
        : "La connexion a été coupée. Réessaie.");
    } finally {
      request.current = null;
      setPending(false);
      // Le compteur du jour (et un éventuel « quota atteint ») se met à jour.
      router.refresh();
    }
  }

  const usageLine = botUsageLabel(usage);
  // La réponse en cours d'écriture : pas encore de boutons dessous.
  const writing = pending && turns[turns.length - 1]?.role === "bot";

  return (
    <section className="space-y-3" aria-labelledby="bot-regles">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="bot-regles"
          className="flex items-center gap-2 text-sm font-medium tracking-wide text-muted-foreground uppercase"
        >
          <MessageCircleQuestion className="size-4" />
          Une question de règles ? Demande à {MASCOT_NAME}
        </h2>
        {turns.length > 0 && !pending ? (
          <button
            type="button"
            onClick={() => {
              setTurns([]);
              setError(null);
            }}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Effacer
          </button>
        ) : null}
      </div>

      {!hasRulebook && !hasVideo && !hasGuide ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-4">
          <Mascot mood="reflexion" size={56} />
          <p className="min-w-40 flex-1 text-sm text-muted-foreground">
            {MASCOT_NAME} répond d&apos;après le livret de règles. Ajoute le PDF de {gameName} (ou
            une vidéo de règles, plus bas) pour lui poser tes questions.
          </p>
          <Link href={addRulebookHref} className="text-sm font-medium underline underline-offset-4">
            Ajouter un livret
          </Link>
        </div>
      ) : (
        <div className="space-y-3 rounded-3xl border border-paper-edge bg-card p-4 shadow-paper sm:p-5">
          {turns.length === 0 ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-2xl bg-cherry p-3 text-[#fff9ed] motion-safe:animate-in motion-safe:fade-in">
                <TapMascot moods={["dandy", "cool", "joie", "magicienne", "zen", "surprise"]} size={64} />
                <p className="min-w-0 flex-1 text-sm leading-relaxed">
                  {hasRulebook && hasGuide
                    ? `${MASCOT_NAME} répond d'après le guide des règles de ${gameName}, pour ta partie, en citant la fiche. Si ce n'est pas dans le guide, elle peut chercher dans le livret.`
                    : hasRulebook
                    ? `${MASCOT_NAME} cherche d'abord dans le guide de ${gameName}, puis dans le livret si besoin, et cite sa source.`
                    : hasGuide
                      ? `${MASCOT_NAME} répond d'après le guide des règles de ${gameName}, en citant la fiche. Pas de livret : ce qui n'est pas dans le guide, elle te le dit.`
                      : `Pas de livret : ${MASCOT_NAME} regarde la vidéo de règles de ${gameName} et cite le minutage. C'est plus lent, et moins sûr qu'un livret.`}{" "}
                  La discussion s&apos;efface en quittant la fiche.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => void ask(ex)}
                    disabled={pending}
                    className="min-h-11 rounded-full border bg-background px-3.5 text-sm font-medium hover:bg-accent"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="space-y-3" aria-live="polite">
              {turns.map((t, i) => (
                <li key={i} className={cn("flex items-end gap-2", t.role === "user" && "justify-end")}>
                  {/* Griotte à côté de sa réponse : elle montre du doigt
                      quand c'est dans le livret, réfléchit quand ça en sort. */}
                  {t.role === "bot" ? (
                    // Elle saute quand la réponse arrive (l'humeur change).
                    <m.span
                      key={writing && i === turns.length - 1 ? "loupe" : botAnswerMood(t.text)}
                      initial={reduce ? false : { y: -4, scale: 0.95 }}
                      animate={{ y: 0, scale: 1 }}
                      transition={reduce ? INSTANT : POP_SPRING}
                      className="shrink-0"
                    >
                      <Mascot
                        mood={writing && i === turns.length - 1 ? "loupe" : botAnswerMood(t.text)}
                        size={44}
                      />
                    </m.span>
                  ) : null}
                  <div
                    className={cn(
                      "min-w-0 rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed",
                      t.role === "user"
                        ? "ml-8 bg-primary text-primary-foreground"
                        : "flex-1 border border-paper-edge bg-paper text-paper-foreground",
                    )}
                  >
                  <span className="sr-only">{t.role === "user" ? "Toi : " : `${MASCOT_NAME} : `}</span>
                  {t.role === "user" ? (
                    t.text
                  ) : (
                    <>
                      <MarkdownContent value={linkCitations(t.text, { rulebooks, videoUrl })} />
                      {t.text === BOT_NOT_IN_GUIDE ? (
                        // Guide d'abord : la lecture du livret, sur demande.
                        i === turns.length - 1 && !pending && (hasRulebook || hasVideo) ? (
                          <div className="mt-2 border-t border-paper-edge pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                void ask(turns[i - 1]?.text ?? "", {
                                  history: turns.slice(0, i - 1),
                                  withRulebook: true,
                                })
                              }
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                              <BookOpen className="size-4" aria-hidden />
                              {hasRulebook ? "Chercher dans le livret" : "Regarder la vidéo de règles"}
                            </button>
                          </div>
                        ) : null
                      ) : null}
                    </>
                  )}
                  </div>
                </li>
              ))}
              {pending && !writing ? (
                <li className="flex items-end gap-2">
                  <Mascot mood="loupe" size={44} />
                  <div className="flex flex-1 items-center gap-2 rounded-2xl border border-paper-edge bg-paper px-3.5 py-2.5 text-sm text-paper-muted">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {watching
                      ? `${MASCOT_NAME} regarde la vidéo, patiente un peu…`
                      : `${MASCOT_NAME} cherche la règle…`}
                  </div>
                </li>
              ) : null}
            </ol>
          )}
          <div ref={endRef} />

          {error ? (
            <div className="flex items-center gap-2">
              <Mascot mood="panique" size={44} />
              <p role="alert" className="min-w-0 flex-1 text-sm text-destructive">
                {error}
              </p>
            </div>
          ) : null}

          {(hasRulebook || hasGuide) && hasVideo ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={withVideo}
                onChange={(e) => setWithVideo(e.target.checked)}
                className="size-4 accent-primary"
              />
              Regarder aussi la vidéo pour cette question (plus lent)
            </label>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
            className="flex items-end gap-2"
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Ta question sur les règles de {gameName}</span>
              <textarea
                readOnly={pending}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void ask(question);
                  }
                }}
                rows={1}
                maxLength={BOT_MAX_QUESTION}
                placeholder="Peut-on jouer deux cartes dans le même tour ?"
                className="block max-h-32 min-h-11 w-full resize-none rounded-lg border border-field bg-background px-3 py-2.5 text-base outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            {pending ? (
              <Button type="button" variant="outline" className="min-h-11" onClick={() => request.current?.abort()}>
                Arrêter
              </Button>
            ) : (
              <Button type="submit" size="icon" className="size-11 shrink-0" disabled={question.trim().length < 2} aria-label="Envoyer la question">
                <Send />
              </Button>
            )}
          </form>

          {usageLine ? (
            <p className="text-xs text-muted-foreground tabular-nums">{usageLine}</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
