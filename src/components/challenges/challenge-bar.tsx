// Barre statique : sa valeur réelle est présente dès le premier rendu.
// Une réussite nouvellement observée peut déclencher un toast ponctuel.
"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { Mascot } from "@/components/shared/mascot";
import { cn } from "@/lib/utils";
import { recordChallengeProgress } from "./challenge-memory";

export function ChallengeBar({ id, title, progress, target, done }: {
  id: string; title: string; progress: number; target: number; done: boolean;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, target > 0 ? progress / target : 0)) * 100);
  useEffect(() => {
    if (!recordChallengeProgress(id, progress, target, done)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    toast.custom(() => (
      <div className="flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-xl border bg-card p-3 text-card-foreground shadow-lg">
        <Mascot state="reussir" size={64} />
        <p className="min-w-0 text-sm leading-snug"><strong className="text-primary">Défi réussi !</strong><br />{title}</p>
      </div>
    ), { duration: 4000, id: `defi-${id}` });
  }, [id, title, progress, target, done]);

  return <div className={cn("h-full rounded-full", done ? "bg-teal" : "bg-primary")} style={{ width: `${pct}%` }} />;
}
