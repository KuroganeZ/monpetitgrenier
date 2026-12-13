// Le podium qui suit l'enregistrement d'une partie : les marches poussent
// (3e, 2e, puis 1re), les jetons des joueurs tombent dessus, les scores
// défilent, la couronne se pose sur le vainqueur et les confettis partent.
// Puis l'annonce, et « Voir le carnet ».
//
// Client Component, en plein écran par-dessus le formulaire. Il ne reçoit
// que le classement déjà calculé par le formulaire (rankEntries,
// deriveWinners) : rien n'est recalculé ici.

"use client";

import { useEffect, useState } from "react";
import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PodiumPlayer = { name: string; score: number | null; winner: boolean };

/** Les marches, de gauche à droite : 2e, 1er, 3e (ou 2e, 1er à deux). */
const STEPS = [
  { rank: 1, height: "h-28", delay: 400, avatar: 60, tone: "bg-[#E6DAC6]" },
  { rank: 0, height: "h-40", delay: 800, avatar: 72, tone: "bg-mustard-300" },
  { rank: 2, height: "h-20", delay: 0, avatar: 52, tone: "bg-[#C9BBA5]" },
];
const CROWN_AT = 1800;
const ANNOUNCE_AT = 2100;

/** Les scores défilent de 0 à leur valeur pendant que les marches poussent. */
function useScoresRolling(scores: (number | null)[], starts: number[]): (number | null)[] {
  const [shown, setShown] = useState<(number | null)[]>(() => scores.map((s) => (s == null ? null : 0)));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setShown(scores), 0);
      return () => clearTimeout(t);
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    scores.forEach((score, k) => {
      if (score == null) return;
      for (let f = 1; f <= 20; f++) {
        timers.push(
          setTimeout(() => {
            setShown((prev) => prev.map((v, i) => (i === k ? Math.round((score * f) / 20) : v)));
          }, starts[k]! + 500 + f * 35),
        );
      }
    });
    return () => timers.forEach(clearTimeout);
    // Joué une fois, à l'ouverture du podium.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return shown;
}

export function PlayPodium({
  gameName,
  players,
  sentence,
  newRecord = false,
  recap,
  onDone,
  onRematch,
}: {
  gameName: string;
  /** Les joueurs, du premier au dernier. */
  players: PodiumPlayer[];
  /** L'annonce du résultat (resultSentence). */
  sentence: string;
  /** La meilleure marque bat le record du jeu. */
  newRecord?: boolean;
  recap?: string;
  onDone: () => void;
  /** « Revanche » : mêmes joueurs, scores à zéro (partie en direct). */
  onRematch?: () => void;
}) {
  const steps = STEPS.filter((s) => s.rank < players.length);
  const starts = players.map((_, i) => STEPS.find((s) => s.rank === i)?.delay ?? 0);
  const shown = useScoresRolling(
    players.map((p) => p.score),
    starts,
  );
  const rest = players.slice(3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Résultat de la partie de ${gameName}`}
      className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-[#123d35] pt-[env(safe-area-inset-top)] text-[#FBF6EC]"
    >
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        <div className="px-5 pt-6 text-center">
          <p className="animate-fade-up font-heading text-sm font-extrabold tracking-wide text-mustard-300 uppercase">
            {gameName} · partie enregistrée
          </p>
          <p
            className="animate-fade-up mt-1 font-heading text-4xl leading-[0.95] font-black text-balance uppercase [font-stretch:62.5%]"
            style={{ animationDelay: `${ANNOUNCE_AT}ms` }}
            aria-live="polite"
          >
            {sentence}
          </p>
          {recap && <p className="mt-4 text-lg font-semibold text-[#ffcd83] tabular-nums motion-safe:animate-in motion-safe:fade-in">{recap}</p>}
          {newRecord ? (
            <p
              className="animate-pop mx-auto mt-3 w-fit rounded-full bg-mustard-300 px-3 py-1 font-heading text-sm font-extrabold text-ink uppercase"
              style={{ animationDelay: `${ANNOUNCE_AT + 400}ms` }}
            >
              Nouveau record&nbsp;!
            </p>
          ) : null}
        </div>

        <div className="relative mt-6 flex h-80 items-end justify-center gap-2 px-5">
          <Burst big pieces={20} spread={150} top="20%" delay={CROWN_AT + 100} />
          {steps.map((step) => {
            const player = players[step.rank]!;
            const score = shown[step.rank];
            return (
              <div key={step.rank} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                <div className="relative">
                  {player.winner ? (
                    <svg
                      aria-hidden
                      viewBox="0 0 44 34"
                      className="mpg-crown absolute -top-8 left-1/2 -ml-[22px] h-[34px] w-11"
                      style={{ animationDelay: `${CROWN_AT}ms` }}
                    >
                      <path
                        d="M3 30L6 8l10 10 6-15 6 15 10-10 3 22z"
                        fill="var(--color-mustard-300)"
                        stroke="#2a211b"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : null}
                  <span className="mpg-drop inline-flex" style={{ animationDelay: `${step.delay + 450}ms` }}>
                    <PlayerAvatar name={player.name} size={step.avatar} />
                  </span>
                </div>
                <p
                  className="animate-fade-up max-w-full truncate text-sm font-extrabold"
                  style={{ animationDelay: `${step.delay + 450}ms` }}
                >
                  {player.name}
                </p>
                <div
                  className={cn(
                    "mpg-step flex w-full flex-col items-center rounded-t-xl pt-2 text-ink",
                    step.height,
                    step.tone,
                  )}
                  style={{ animationDelay: `${step.delay}ms` }}
                >
                  <span className="font-heading text-4xl leading-none font-black [font-stretch:62.5%]">
                    {step.rank + 1}
                  </span>
                  {score != null ? (
                    <span className="font-heading text-lg font-extrabold tabular-nums">{score} pts</span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-1 flex-col gap-2 bg-background px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-foreground">
          {rest.map((p, i) => (
            <p
              key={`${p.name}-${i}`}
              className="animate-fade-up flex items-center gap-3 text-[15px]"
              style={{ animationDelay: `${ANNOUNCE_AT + 200}ms` }}
            >
              <span className="w-6 font-heading font-extrabold text-muted-foreground">{i + 4}</span>
              <span className="flex-1 font-semibold">{p.name}</span>
              {p.score != null ? <strong className="tabular-nums">{p.score} pts</strong> : null}
            </p>
          ))}
          <div className="mt-auto flex items-center gap-3 pt-3">
            <span className="mpg-hop-in inline-flex" style={{ animationDelay: `${ANNOUNCE_AT + 200}ms` }}>
              <Mascot mood="fete" size={64} />
            </span>
            <div className="flex flex-1 flex-col gap-2">
              <Button type="button" size="lg" autoFocus onClick={onDone}>
                Voir le carnet
              </Button>
              {onRematch ? (
                <Button type="button" size="lg" variant="outline" onClick={onRematch}>
                  Revanche&nbsp;?
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
