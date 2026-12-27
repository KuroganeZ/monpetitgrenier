// Le podium d'enregistrement affiche immédiatement le résultat exact.
// Seuls les confettis et la couronne ajoutent une brève célébration.
//
// Client Component, en plein écran par-dessus le formulaire. Il ne reçoit
// que le classement déjà calculé par le formulaire (rankEntries,
// deriveWinners) : rien n'est recalculé ici.

"use client";

import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PodiumPlayer = { name: string; score: number | null; winner: boolean };

/** Les marches, de gauche à droite : 2e, 1er, 3e (ou 2e, 1er à deux). */
const STEPS = [
  { rank: 1, height: "h-28", avatar: 60, tone: "bg-[#E6DAC6]" },
  { rank: 0, height: "h-40", avatar: 72, tone: "bg-mustard-300" },
  { rank: 2, height: "h-20", avatar: 52, tone: "bg-[#C9BBA5]" },
];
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
  const rest = players.slice(3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Résultat de la partie de ${gameName}`}
      className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-cherry pt-[env(safe-area-inset-top)] text-[#FBF6EC]"
    >
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        <div className="px-5 pt-6 text-center">
          <p className="animate-fade-up font-heading text-sm font-extrabold tracking-wide text-mustard-300 uppercase">
            {gameName} · partie enregistrée
          </p>
          <p
            className="animate-fade-up mt-1 font-heading text-4xl leading-[0.95] font-black text-balance uppercase [font-stretch:62.5%]"
            aria-live="polite"
          >
            {sentence}
          </p>
          {recap && <p className="mt-4 text-lg font-semibold text-cream tabular-nums motion-safe:animate-in motion-safe:fade-in">{recap}</p>}
          {newRecord ? (
            <p
              className="animate-pop mx-auto mt-3 w-fit rounded-full bg-mustard-300 px-3 py-1 font-heading text-sm font-extrabold text-ink uppercase"
            >
              Nouveau record&nbsp;!
            </p>
          ) : null}
        </div>

        <div className="relative mt-6 flex h-80 items-end justify-center gap-2 px-5">
          <Burst big pieces={20} spread={150} top="20%" />
          {steps.map((step) => {
            const player = players[step.rank]!;
            const score = player.score;
            return (
              <div key={step.rank} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                <div className="relative">
                  {player.winner ? (
                    <svg
                      aria-hidden
                      viewBox="0 0 44 34"
                      className="mpg-crown absolute -top-8 left-1/2 -ml-[22px] h-[34px] w-11"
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
                  <span className="inline-flex">
                    <PlayerAvatar name={player.name} size={step.avatar} />
                  </span>
                </div>
                <p
                  className="animate-fade-up max-w-full truncate text-sm font-extrabold"
                >
                  {player.name}
                </p>
                <div
                  className={cn(
                    "flex w-full flex-col items-center rounded-t-xl pt-2 text-ink",
                    step.height,
                    step.tone,
                  )}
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
            >
              <span className="w-6 font-heading font-extrabold text-muted-foreground">{i + 4}</span>
              <span className="flex-1 font-semibold">{p.name}</span>
              {p.score != null ? <strong className="tabular-nums">{p.score} pts</strong> : null}
            </p>
          ))}
          <div className="mt-auto flex items-center gap-3 pt-3">
            <span className="mpg-hop-in inline-flex">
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
