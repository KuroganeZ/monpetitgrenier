// Le bot de règles, dans l'onglet « Règles » d'un jeu : une discussion où
// l'on pose ses questions en cours de partie. Il répond d'après les
// livrets (PDF), les règles maison et l'aide de jeu, en citant la page.
// Si le jeu a une vidéo de règles, on peut la lui faire regarder aussi
// (case à cocher : c'est plus lent) ; sans livret, il n'a qu'elle.
//
// La discussion vit dans la page : rien n'est enregistré, elle s'efface en
// quittant la fiche. Chaque question renvoie les échanges précédents au
// serveur (cf. lib/rules-bot.ts, server/rules-bot.ts).

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BookMarked, Loader2, MessageCircleQuestion, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { BOT_MAX_QUESTION, type BotTurn } from "@/lib/rules-bot";
import { cn } from "@/lib/utils";

type Props = {
  gameId: string;
  gameName: string;
  hasRulebook: boolean;
  /** Le jeu a une vidéo de règles que le bot peut regarder. */
  hasVideo: boolean;
  /** Où ajouter un livret, quand le jeu n'en a pas. */
  addRulebookHref: string;
  action: (input: {
    gameId: string;
    question: string;
    history: BotTurn[];
    withVideo: boolean;
  }) => Promise<{ ok: true; answer: string } | { ok: false; error: string }>;
};

const EXAMPLES = ["Comment on met en place ?", "Que fait-on à son tour ?", "Comment compte-t-on les points ?"];

export function RulesBot({ gameId, gameName, hasRulebook, hasVideo, addRulebookHref, action }: Props) {
  const [turns, setTurns] = useState<BotTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Sans livret, la vidéo est la seule source : jointe d'office.
  const [withVideo, setWithVideo] = useState(false);
  const useVideo = hasVideo && (withVideo || !hasRulebook);
  const [pending, startTransition] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  // La dernière réponse reste sous les yeux.
  useEffect(() => {
    if (turns.length > 0) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns, pending]);

  function ask(text: string) {
    const q = text.trim();
    if (!q || pending) return;
    const history = turns;
    setTurns([...history, { role: "user", text: q }]);
    setQuestion("");
    setError(null);
    startTransition(async () => {
      const result = await action({ gameId, question: q, history, withVideo: useVideo });
      if (result.ok) {
        setTurns((t) => [...t, { role: "bot", text: result.answer }]);
      } else {
        // La question revient dans le champ : rien à retaper.
        setTurns(history);
        setQuestion(q);
        setError(result.error);
      }
    });
  }

  return (
    <section className="space-y-3" aria-labelledby="bot-regles">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="bot-regles"
          className="flex items-center gap-2 text-sm font-medium tracking-wide text-muted-foreground uppercase"
        >
          <MessageCircleQuestion className="size-4" />
          Une question de règles ?
        </h2>
        {turns.length > 0 ? (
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

      {!hasRulebook && !hasVideo ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-4">
          <BookMarked className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-40 flex-1 text-sm text-muted-foreground">
            Le bot répond d&apos;après le livret de règles. Ajoute le PDF de {gameName} (ou
            une vidéo de règles, plus bas) pour lui poser tes questions.
          </p>
          <Link href={addRulebookHref} className="text-sm font-medium underline underline-offset-4">
            Ajouter un livret
          </Link>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl bg-card p-3 shadow-paper">
          {turns.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {hasRulebook
                  ? `Le bot lit le livret de ${gameName}, tes règles maison et l'aide de jeu, et cite la page.`
                  : `Pas de livret : le bot regarde la vidéo de règles de ${gameName} et cite le minutage. C'est plus lent, et moins sûr qu'un livret.`}{" "}
                La discussion s&apos;efface en quittant la fiche.
              </p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => ask(ex)}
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
                <li
                  key={i}
                  className={cn(
                    "rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed",
                    t.role === "user"
                      ? "ml-8 bg-primary text-primary-foreground"
                      : "mr-4 border border-paper-edge bg-paper text-paper-foreground",
                  )}
                >
                  <span className="sr-only">{t.role === "user" ? "Toi : " : "Le bot : "}</span>
                  {t.role === "user" ? t.text : <MarkdownContent value={t.text} />}
                </li>
              ))}
              {pending ? (
                <li className="mr-4 flex items-center gap-2 rounded-2xl border border-paper-edge bg-paper px-3.5 py-2.5 text-sm text-paper-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  {useVideo ? "Le bot regarde la vidéo, patiente un peu…" : "Le bot relit le livret…"}
                </li>
              ) : null}
            </ol>
          )}
          <div ref={endRef} />

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {hasRulebook && hasVideo ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={withVideo}
                onChange={(e) => setWithVideo(e.target.checked)}
                className="size-4 accent-primary"
              />
              Regarder aussi la vidéo de règles (plus lent)
            </label>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="flex items-end gap-2"
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Ta question sur les règles de {gameName}</span>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    ask(question);
                  }
                }}
                rows={1}
                maxLength={BOT_MAX_QUESTION}
                placeholder="Peut-on jouer deux cartes dans le même tour ?"
                className="block max-h-32 min-h-11 w-full resize-none rounded-lg border border-field bg-background px-3 py-2.5 text-base outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <Button type="submit" size="icon" className="size-11 shrink-0" disabled={pending || question.trim().length < 2} aria-label="Envoyer la question">
              {pending ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
