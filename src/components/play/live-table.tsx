// Les scores restent dans l'ordre des joueurs : rang et tour sont deux
// états distincts et les commandes ne changent jamais de place.
"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mascot } from "@/components/shared/mascot";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { cn } from "@/lib/utils";
import styles from "./score-layout.module.css";

export type TableLine = { key: string; name: string; score: number };

export function LiveTable({
  lines,
  leader,
  rankByKey,
  turnKey,
  step,
  showButtons,
  showRank,
  onBump,
  onSet,
}: {
  lines: TableLine[];
  /** Le meneur seul en tête (soleLeader), ou null. */
  leader: string | null;
  rankByKey: Map<string, number>;
  /** La ligne dont c'est le tour. */
  turnKey: string | null;
  step: number;
  /** Les boutons − / + (mode compteur). */
  showButtons: boolean;
  /** Le rang de chacun (pas en coopératif). */
  showRank: boolean;
  onBump: (key: string, delta: number) => void;
  /** Un total tapé à la main. */
  onSet: (key: string, value: number) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);

  // Griotte annonce un changement de tête — pas le premier meneur venu au
  // premier point, seulement quand quelqu'un en dépasse un autre. On garde
  // le dernier meneur à travers une égalité : 5-5 puis 6-5, c'est bien
  // un dépassement.
  const [lastLeader, setLastLeader] = useState(leader);
  const [cheer, setCheer] = useState<string | null>(null);
  if (leader && leader !== lastLeader) {
    setLastLeader(leader);
    if (lastLeader) setCheer(leader);
  }
  useEffect(() => {
    if (!cheer) return;
    const id = window.setTimeout(() => setCheer(null), 2600);
    return () => window.clearTimeout(id);
  }, [cheer]);
  const cheerName = lines.find((l) => l.key === cheer)?.name;

  return (
    <div className="flex flex-col gap-3">
      {/* Réserve stable : un changement de meneur ne déplace pas les
          boutons au moment où les joueurs double-tapent sur les points. */}
      <div aria-live="polite" className="flex min-h-9 min-w-0 items-center gap-2 text-sm text-muted-foreground">
        {cheerName ? <><Mascot mood="surprise" size={32} /><span title={`${cheerName} passe en tête !`} className="min-w-0 truncate font-semibold text-foreground">{cheerName} passe en tête&nbsp;!</span></>
          : <p className="min-w-0 truncate">Touchez un score pour le saisir directement.</p>}
      </div>

      <div className={cn(styles.ledger, "divide-y rounded-xl border bg-card")} aria-label="Scores de la table">
        {lines.filter(line => line.name.trim()).map((line) => {
          const rank = rankByKey.get(line.key);
          const isLeader = leader === line.key;
          const isTurn = turnKey === line.key;
          const name = line.name.trim();
          return (
            <div
              key={line.key}
              data-score-player={line.key}
              data-current-turn={isTurn || undefined}
              data-leader={isLeader || undefined}
              className={cn(
                styles.liveRow,
                "relative px-3 py-3 first:rounded-t-xl last:rounded-b-xl",
                isTurn && "bg-success/10 shadow-[inset_4px_0_var(--teal)]",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                {showRank && rank != null ? (
                  <span className="w-5 shrink-0 text-center text-sm font-bold tabular-nums text-muted-foreground" aria-label={`Rang de ${name} : ${rank}`}>{rank}</span>
                ) : null}
                <PlayerAvatar name={name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{name}</p>
                  <div className="flex min-h-4 flex-wrap gap-x-2 gap-y-1 text-xs">
                    {isTurn ? <span className="font-semibold text-success">À son tour</span> : null}
                    {isLeader ? <span className="font-semibold text-muted-foreground">En tête</span> : null}
                  </div>
                </div>
              </div>

              <div className={cn(styles.liveControls, "flex min-w-0 items-center gap-2")}>
                {showButtons ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onBump(line.key, -step)}
                    aria-label={`Retirer ${step} à ${line.name}`}
                    className="h-12 min-w-11 shrink-0 gap-1 px-2"
                  >
                    <Minus />
                    {step}
                  </Button>
                ) : null}
                {editing === line.key ? (
                  <form
                    className="min-w-0 flex-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const raw = new FormData(e.currentTarget).get("total");
                      const value = Number(String(raw).replace(",", ".").trim());
                      if (String(raw).trim() !== "" && Number.isFinite(value)) onSet(line.key, Math.round(value));
                      setEditing(null);
                    }}
                  >
                    <Input
                      name="total"
                      autoFocus
                      inputMode="numeric"
                      enterKeyHint="done"
                      defaultValue={line.score}
                      aria-label={`Total de ${name}`}
                      onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                      className="h-12 min-w-0 text-center text-xl font-bold tabular-nums"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(line.key)}
                    aria-label={`Taper le total de ${name} (${line.score})`}
                    className="flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-lg border border-field bg-card px-1 text-center transition-colors hover:bg-muted/60"
                  >
                    <span key={line.score} className="inline-block max-w-full animate-bump font-heading text-[clamp(1rem,4vw,1.5rem)] leading-tight font-black break-all tabular-nums">
                      {line.score}
                    </span>
                  </button>
                )}
                {showButtons ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onBump(line.key, step)}
                    aria-label={`Ajouter ${step} à ${line.name}`}
                    className="h-12 min-w-11 shrink-0 gap-1 px-2"
                  >
                    <Plus />
                    {step}
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
