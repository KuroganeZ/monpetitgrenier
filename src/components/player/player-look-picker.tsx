// Choisir le jeton d'un ami, sur sa fiche : un dé parmi les vingt de la
// planche, et la couleur de son disque.
//
// Replié par défaut : on vient sur la fiche pour voir ce que quelqu'un a
// joué. Déplié, l'aperçu suit les choix avant d'enregistrer, et un couple
// dé + couleur déjà porté par un autre ami est signalé tout de suite (le
// serveur le refuse de toute façon, cf. setPlayerLook).

"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Loader2, Palette } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { AVATAR_IMAGES } from "@/lib/player-avatar";
import { AVATAR_COLORS, nextFreeLook } from "@/lib/player-look";
import { cn } from "@/lib/utils";
import type { PlayerActionResult } from "@/app/(owner)/amis/actions";

type Props = {
  playerId: string;
  name: string;
  current: { die: number | null; color: string | null };
  /** Les jetons des autres amis. */
  taken: { die: number; color: string; name: string }[];
  action: (
    id: string,
    input: { die: number; color: string },
  ) => Promise<PlayerActionResult>;
};

export function PlayerLookPicker({ playerId, name, current, taken, action }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  // Sans jeton encore : on part du premier couple libre.
  const start =
    current.die != null && current.color != null
      ? { die: current.die, color: current.color }
      : (nextFreeLook(taken) ?? { die: 1, color: AVATAR_COLORS[0].key });
  const [die, setDie] = useState(start.die);
  const [color, setColor] = useState<string>(start.color);

  const holder = taken.find((t) => t.die === die && t.color === color);
  const unchanged = die === current.die && color === current.color;

  function save() {
    startTransition(async () => {
      const result = await action(playerId, { die, color });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Jeton de ${name} enregistré.`);
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        onClick={() => setOpen(true)}
      >
        <Palette />
        {current.die != null ? "Changer son jeton" : "Choisir son jeton"}
      </Button>
    );
  }

  return (
    <section
      aria-labelledby="jeton-titre"
      className="space-y-4 rounded-xl border bg-card p-4 shadow-xs"
    >
      <div className="flex items-center gap-4">
        <PlayerAvatar name={name} size={72} look={{ die, color }} plain />
        <div className="min-w-0">
          <h2 id="jeton-titre" className="font-heading text-lg font-extrabold">
            Le jeton de {name}
          </h2>
          <p
            role="status"
            className={cn(
              "text-sm",
              holder ? "font-medium text-destructive" : "text-muted-foreground",
            )}
          >
            {holder
              ? `${holder.name} a déjà ce jeton : change le dé ou la couleur.`
              : "Un dé et une couleur que personne d'autre n'a."}
          </p>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Sa couleur</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={color === c.key}
              onClick={() => setColor(c.key)}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-full border-2 pr-3 pl-1.5 text-sm font-medium",
                color === c.key ? "border-ink bg-background" : "border-transparent",
              )}
            >
              <span
                className="flex size-8 items-center justify-center rounded-full border-2 border-ink text-ink"
                style={{ backgroundColor: c.value }}
              >
                {color === c.key ? (
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                ) : null}
              </span>
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Son dé</legend>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {AVATAR_IMAGES.map((src, i) => {
            const n = i + 1;
            const selected = die === n;
            return (
              <button
                key={src}
                type="button"
                aria-pressed={selected}
                aria-label={`Dé n° ${n}`}
                onClick={() => setDie(n)}
                className={cn(
                  "relative aspect-square min-h-11 overflow-hidden rounded-xl border-2 bg-paper",
                  selected ? "border-ink ring-2 ring-mustard-400" : "border-paper-edge",
                )}
              >
                <Image
                  src={src}
                  width={96}
                  height={96}
                  unoptimized
                  alt=""
                  draggable={false}
                  className="size-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={save}
          disabled={pending || Boolean(holder) || unchanged}
        >
          {pending ? <Loader2 className="animate-spin" /> : null}
          Enregistrer
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => {
            setDie(start.die);
            setColor(start.color);
            setOpen(false);
          }}
        >
          Annuler
        </Button>
      </div>
    </section>
  );
}
