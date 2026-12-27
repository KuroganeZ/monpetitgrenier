// La marque d'un défi atteint. La première fois qu'on le voit réussi,
// une médaille s'imprime, des confettis partent et Griotte le fête ;
// ensuite, une simple coche.

"use client";

import { useEffect } from "react";
import { CircleCheck, Star } from "lucide-react";
import { toast } from "sonner";
import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { rememberCelebrated, useNotYetCelebrated } from "./challenge-memory";

export function ChallengeMedal({ id, title }: { id: string; title: string }) {
  const fresh = useNotYetCelebrated(id);

  useEffect(() => {
    // Atteint et affiché : retenu comme fêté, qu'on l'ait fêté ou non.
    rememberCelebrated(id);
    if (!fresh) return;
    toast.custom(
      () => (
        <div className="flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-2xl bg-ink py-2 pr-4 pl-2 text-ink-foreground shadow-lg">
          <Mascot state="reussir" size={64} />
          <p className="text-sm leading-snug">
            <strong className="text-mustard-300">Défi réussi !</strong>
            <br />
            {title}
          </p>
        </div>
      ),
      { duration: 4000 },
    );
  }, [fresh, id, title]);

  if (!fresh) {
    return <CircleCheck className="size-5 shrink-0 text-sapin-600 dark:text-sapin-400" aria-label="Atteint" />;
  }
  return (
    <span className="relative inline-flex size-7 shrink-0" role="img" aria-label="Atteint">
      <Burst pieces={12} spread={44} delay={300} />
      <span className="mpg-medal flex size-7 items-center justify-center rounded-full border-2 border-paper bg-mustard-300 text-ink shadow-sm">
        <Star className="size-4 fill-current" aria-hidden />
      </span>
    </span>
  );
}
