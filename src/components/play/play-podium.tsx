// Résultat après enregistrement. Les rangs ex æquo restent identiques,
// sans mettre artificiellement le premier d'une égalité sur une marche
// plus haute. Le dialogue isole le résultat du reste de l'application.
"use client";

import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type PodiumPlayer = { name: string; score: number | null; winner: boolean };

export function PlayPodium({ gameName, players, sentence, newRecord = false, recap, onDone, onRematch }: {
  gameName: string;
  /** Classement déjà ordonné par le formulaire, du premier au dernier. */
  players: PodiumPlayer[];
  sentence: string;
  newRecord?: boolean;
  recap?: string;
  onDone: () => void;
  onRematch?: () => void;
}) {
  const results = players.map(p => ({ ...p, rank: players.findIndex(other => other.score === p.score) + 1 }));
  return (
    <Dialog open>
      <DialogContent showCloseButton={false} className="max-w-[calc(100%-1rem)] gap-4 p-3 sm:max-w-xl sm:p-5">
        <div className="relative overflow-hidden rounded-xl border bg-secondary p-4">
          <div className="relative z-10 flex min-w-0 items-center gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{gameName} · Partie enregistrée</p>
              <DialogTitle className="font-heading text-lg font-extrabold break-words sm:text-xl">Résultat de la partie de {gameName}</DialogTitle>
              <DialogDescription className="font-heading text-base font-bold text-foreground break-words" aria-live="polite">{sentence}</DialogDescription>
              {recap && <p className="font-semibold tabular-nums">{recap}</p>}
              {newRecord ? <p className="font-semibold text-success">Nouveau record&nbsp;!</p> : null}
            </div>
            <Mascot state="reussir" size={64} animate />
          </div>
          <Burst pieces={12} spread={74} />
        </div>
        <ol aria-label="Classement final" className="divide-y rounded-xl border bg-card">
          {results.map((p, i) => (
            <li key={i} className={cn("flex min-w-0 items-center gap-2 px-3 py-3 first:rounded-t-xl last:rounded-b-xl", p.winner && "bg-success/10")}>
              <span className="w-6 shrink-0 text-center text-lg font-extrabold tabular-nums" aria-label={`Rang de ${p.name} : ${p.rank}`}>{p.rank}</span>
              <PlayerAvatar name={p.name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{p.name}</p>
                {p.winner ? <p className="text-xs font-semibold text-success">{results.filter(r => r.winner).length > 1 ? "Ex æquo" : "Victoire"}</p> : null}
              </div>
              {p.score != null ? <strong className="shrink-0 text-lg tabular-nums">{p.score} pts</strong> : null}
            </li>
          ))}
        </ol>
        <div className={cn("grid gap-3", onRematch && "sm:grid-cols-2")}>
          <Button type="button" size="lg" autoFocus onClick={onDone}>Voir le carnet</Button>
          {onRematch ? <Button type="button" size="lg" variant="outline" onClick={onRematch}>Revanche&nbsp;?</Button> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
