// La table de jeu d'une partie en cours : une carte par joueur, posée
// comme un jeton sur la table.
//
// - Le total en gros chiffres, lisible du bout de la table. Le toucher
//   permet de le taper directement (fin de manche comptée sur papier, erreur
//   à corriger) : l'écart s'inscrit au journal comme un coup ordinaire.
// - La couronne du meneur glisse d'une carte à l'autre quand la tête
//   change, et Griotte l'annonce. Égalité : pas de couronne, personne ne
//   mène seul.
// - Le joueur dont c'est le tour est cerclé : on voit de loin qui joue.
//
// Pas de tri : la carte de quelqu'un ne doit pas bouger sous son doigt
// quand un autre marque des points.

"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mascot } from "@/components/shared/mascot";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { INSTANT, PILL_SPRING, POP_SPRING } from "@/components/motion/springs";
import { cn } from "@/lib/utils";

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
  const reduce = useReducedMotion();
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
      <div aria-live="polite" className="empty:hidden">
        <AnimatePresence>
          {cheerName ? (
            <m.p
              key={cheer}
              initial={reduce ? false : { opacity: 1, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: INSTANT } : { opacity: 0, y: -4 }}
              transition={reduce ? INSTANT : POP_SPRING}
              className="flex items-center gap-2 rounded-2xl border border-paper-edge bg-paper px-3 py-1.5 font-heading font-bold text-paper-foreground shadow-paper"
            >
              <Mascot mood="surprise" size={36} />
              {cheerName} passe en tête&nbsp;!
            </m.p>
          ) : null}
        </AnimatePresence>
      </div>

      <div className={cn("grid gap-3", lines.length >= 3 && "grid-cols-2")}>
        {lines.map((line) => {
          const rank = rankByKey.get(line.key);
          const isLeader = leader === line.key;
          const isTurn = turnKey === line.key;
          const name = line.name || "?";
          return (
            <div
              key={line.key}
              className={cn(
                "relative flex flex-col gap-2 rounded-2xl border-2 bg-card p-3 shadow-paper transition-colors",
                isLeader ? "border-mustard-400 bg-mustard-50 dark:bg-mustard-300/10" : "border-transparent",
                isTurn && "ring-4 ring-ink/80 ring-offset-2 ring-offset-background dark:ring-mustard-300/80",
              )}
            >
              {isLeader ? (
                // Une seule couronne pour toute la table : layoutId la fait
                // glisser jusqu'au nouveau meneur.
                <m.span
                  layoutId={reduce ? undefined : "live-crown"}
                  transition={reduce ? INSTANT : PILL_SPRING}
                  className="absolute -top-3 right-3"
                  role="img"
                  aria-label="En tête"
                >
                  <svg aria-hidden viewBox="0 0 44 34" className="h-6 w-8">
                    <path
                      d="M3 30L6 8l10 10 6-15 6 15 10-10 3 22z"
                      fill="var(--color-mustard-300)"
                      stroke="#2a211b"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </m.span>
              ) : null}

              <div className="flex min-w-0 items-center gap-2">
                <PlayerAvatar name={name} size={lines.length >= 3 ? 36 : 44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{line.name}</p>
                  {showRank && rank ? (
                    <p className="text-xs text-muted-foreground">
                      {rank}
                      <sup>{rank === 1 ? "er" : "e"}</sup>
                      {isTurn ? " · à son tour" : null}
                    </p>
                  ) : isTurn ? (
                    <p className="text-xs text-muted-foreground">à son tour</p>
                  ) : null}
                </div>
              </div>

              {editing === line.key ? (
                <form
                  className="flex gap-2"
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
                    className="h-12 min-w-0 flex-1 text-center text-2xl font-semibold tabular-nums"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(line.key)}
                  aria-label={`Taper le total de ${name} (${line.score})`}
                  className="rounded-xl py-1 text-center transition hover:bg-muted/60"
                >
                  {/* key = le score : chaque changement rejoue « bump », un
                      petit toc qui confirme de loin que le point est compté. */}
                  <span key={line.score} className="inline-block animate-bump font-heading text-5xl leading-none font-black tabular-nums [font-stretch:75%]">
                    {line.score}
                  </span>
                </button>
              )}

              {showButtons ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onBump(line.key, -step)}
                    aria-label={`Retirer ${step} à ${line.name}`}
                    className="h-12 min-w-0 flex-1 px-1"
                  >
                    <Minus />
                    {step}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onBump(line.key, step)}
                    aria-label={`Ajouter ${step} à ${line.name}`}
                    className="h-12 min-w-0 flex-1 px-1"
                  >
                    <Plus />
                    {step}
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
