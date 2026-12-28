// Récit feuilletable : la carte ne change jamais sans action. Les
// commandes visibles, le clavier et l'export PNG réel sont conservés.
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RetroShareButton } from "./retro-share-button";

export type StoryCard = { id: string; summary: string; node: React.ReactNode };

export function RetroStory({ year, cards }: { year: number; cards: StoryCard[] }) {
  const [index, setIndex] = useState(0);
  const last = cards.length - 1;
  const card = cards[index]!;
  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      setIndex(i => Math.max(0, Math.min(last, i + (e.key === "ArrowRight" ? 1 : -1))));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  return (
    <section aria-label={`Rétro ${year}, cartes de la rétrospective`}
      className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(15rem,0.8fr)] lg:gap-8">
      <div className="flex min-w-0 flex-col items-center gap-3">
        {/* Un format story réel. Sur écran très court, on privilégie une
            carte lisible et un défilement normal plutôt qu'une miniature. */}
        <div className="flex w-[min(100%,28rem,max(16rem,calc((100dvh-17rem)*0.5625)))] lg:w-[min(100%,28rem,max(16rem,calc((100dvh-12rem)*0.5625)))] gap-1" aria-hidden>
          {cards.map((c, i) => <span key={c.id} className={cn("h-1 flex-1 rounded-full bg-muted-foreground/30", i <= index && "bg-primary")} />)}
        </div>
        <div className="w-[min(100%,28rem,max(16rem,calc((100dvh-17rem)*0.5625)))] lg:w-[min(100%,28rem,max(16rem,calc((100dvh-12rem)*0.5625)))]" aria-live="polite" aria-atomic="true" data-retro-stage>
          <div key={card.id}>{card.node}</div>
        </div>
        <p className="text-sm font-semibold tabular-nums text-muted-foreground" aria-live="polite">Carte {index + 1} sur {cards.length}</p>
        <nav aria-label="Feuilleter la rétrospective" className="flex w-full max-w-md items-center justify-between gap-2">
          <Button type="button" variant="outline" className="min-w-0 flex-1 shrink" disabled={index === 0} onClick={() => go(index - 1)}>
            <ChevronLeft aria-hidden /> Carte précédente
          </Button>
          <Button type="button" variant="outline" className="min-w-0 flex-1 shrink" disabled={index === last} onClick={() => go(index + 1)}>
            Carte suivante <ChevronRight aria-hidden />
          </Button>
        </nav>
        <div className="flex flex-wrap justify-center" role="group" aria-label="Sélection de la carte">
          {cards.map((c, i) => <button key={c.id} type="button" aria-label={`Carte ${i + 1} sur ${cards.length}`} aria-pressed={i === index}
            onClick={() => go(i)} className="grid size-11 shrink-0 place-items-center rounded-lg border border-transparent hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <span className={cn("size-3 rounded-full border border-muted-foreground", i === index && "border-primary bg-primary")} aria-hidden />
          </button>)}
        </div>
      </div>
      <aside className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-5 lg:sticky lg:top-4">
        <h2 className="font-heading text-xl font-extrabold">Le carnet de l’année</h2>
        <p className="text-sm text-muted-foreground">Un souvenir à la fois, sans temps imposé. Utilise les flèches ou les boutons pour feuilleter.</p>
        <p className="text-sm font-semibold wrap-anywhere">{card.summary}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <RetroShareButton url={`/retro/${year}/carte/${card.id}`} fileName={`retro-${year}-${card.id}.png`} text={card.summary} />
          <Link href="/bilan" className={buttonVariants({ variant: "outline" })}>Retour au bilan</Link>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">Partage l’image de cette carte, ou télécharge-la si le partage n’est pas disponible sur ton appareil.</p>
      </aside>
    </section>
  );
}
