// La séance de tri : les jeux pas encore notés, un par un, à noter d'un
// toucher. La note part tout de suite (setRatingAction) et le jeu suivant
// arrive ; « Passer » laisse un jeu pour plus tard.
//
// Pensée pour un moment creux, au téléphone : une boîte, son nom, ses
// faits, cinq grosses étoiles.

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { StarRating } from "@/components/game/star-rating";

export type SessionGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** « 2 à 4 joueurs · 1 h à 1 h 30 ». */
  facts: string;
  /** « Joué 3 fois », « Joué avant le journal », « Jamais sorti ». */
  history: string;
};

type Props = {
  games: SessionGame[];
  rate: (gameId: string, rating: number | null) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function RatingSession({ games, rate }: Props) {
  const [index, setIndex] = useState(0);
  const [rated, setRated] = useState(0);
  const [value, setValue] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const game = games[index];

  function next() {
    setValue(null);
    setIndex((i) => i + 1);
  }

  function choose(rating: number | null) {
    if (!game || pending || rating == null) return;
    setValue(rating);
    startTransition(async () => {
      const result = await rate(game.id, rating);
      if (!result.ok) {
        setValue(null);
        toast.error(result.error);
        return;
      }
      setRated((n) => n + 1);
      // Un temps pour voir ses étoiles se poser, puis le jeu suivant.
      await new Promise((r) => setTimeout(r, 350));
      next();
    });
  }

  if (!game) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center shadow-paper">
        <span className="flex size-14 items-center justify-center rounded-full bg-mustard-300 text-ink">
          <Check className="size-7" aria-hidden />
        </span>
        <p className="font-heading text-2xl font-extrabold">
          {rated > 0 ? `${rated} jeu${rated > 1 ? "x" : ""} noté${rated > 1 ? "s" : ""}` : "Plus rien à noter"}
        </p>
        <p className="text-sm text-muted-foreground">
          Tes notes rangent la ludothèque, choisissent le jeu mis en avant et
          aident « Ce soir ? » à te proposer les bons jeux.
        </p>
        <Link href="/?sort=note" className={buttonVariants()}>
          Voir mes jeux par note
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
          <span>
            {rated} noté{rated > 1 ? "s" : ""}
          </span>
          <span>{games.length - index} restant{games.length - index > 1 ? "s" : ""}</span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={games.length}
          aria-valuenow={index}
          aria-label="Avancement de la séance"
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(index / games.length) * 100}%` }} />
        </div>
      </div>

      <article
        key={game.id}
        className="animate-fade-up flex flex-col items-center gap-4 rounded-2xl border border-paper-edge bg-paper p-4 text-center text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)]"
      >
        <div className="relative aspect-square w-56 max-w-full overflow-hidden rounded-xl bg-paper-tint">
          {game.imageUrl ?? game.thumbnailUrl ? (
            <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="224px" fit="contain" />
          ) : (
            <GamePlaceholder name={game.name} className="size-full" />
          )}
        </div>
        <div className="space-y-1">
          <h2 className="font-heading text-3xl leading-none font-black [font-stretch:62.5%]">{game.name}</h2>
          <p className="text-sm text-paper-muted">{game.facts}</p>
          <p className="text-sm font-semibold text-paper-accent">{game.history}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wider text-paper-muted uppercase">Ta note</p>
          <StarRating value={value} onChange={choose} size="lg" disabled={pending} />
        </div>
      </article>

      <Button type="button" variant="outline" size="lg" onClick={next} disabled={pending}>
        <SkipForward />
        Passer, je le noterai plus tard
      </Button>
    </div>
  );
}
