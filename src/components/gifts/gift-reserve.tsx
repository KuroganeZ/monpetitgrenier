// Le bouton de réservation d'un jeu sur la liste de cadeaux : « Je
// l'offre » ouvre un petit champ prénom ; une fois réservé, « Réservé par
// toi » avec « Annuler ». Un jeu pris par un autre n'a qu'une étiquette.
//
// L'état arrive tout calculé du serveur (lib/gift-list.ts, giftState) :
// ce composant ne sait rien des autres réservations.

"use client";

import { useState, useTransition } from "react";
import { Check, Gift, Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GiftState } from "@/lib/gift-list";

type Result = { ok: true } | { ok: false; error: string };

/** Le prénom donné la dernière fois, gardé dans ce navigateur seulement :
 *  une commodité, la liste marche sans (navigation privée). */
const NAME_KEY = "mpg-gift-name";

function savedName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveName(name: string) {
  try {
    window.localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    // Stockage bloqué : tant pis, on redemandera.
  }
}

type Props = {
  shareCode: string;
  gameId: string;
  gameName: string;
  state: GiftState;
  reserveAction: (shareCode: string, input: { gameId: string; name: string }) => Promise<Result>;
  cancelAction: (shareCode: string, input: { gameId: string }) => Promise<Result>;
};

export function GiftReserve({
  shareCode,
  gameId,
  gameName,
  state,
  reserveAction,
  cancelAction,
}: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();

  if (state.kind === "hidden") return null;

  if (state.kind === "taken") {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1.5 text-sm text-muted-foreground">
        <Lock className="size-3.5" aria-hidden />
        Déjà réservé
      </p>
    );
  }

  if (state.kind === "mine") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1.5 text-sm font-semibold text-primary">
          <Check className="size-4" aria-hidden />
          Réservé par toi ({state.name})
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          aria-label={`Annuler la réservation de ${gameName}`}
          onClick={() =>
            startTransition(async () => {
              const r = await cancelAction(shareCode, { gameId });
              if (!r.ok) return void toast.error(r.error);
              toast.success("Réservation annulée.");
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <X />}
          Annuler
        </Button>
      </div>
    );
  }

  if (!open) {
    return (
      <Button
        type="button"
        onClick={() => {
          setName((n) => n || savedName());
          setOpen(true);
        }}
        aria-label={`Offrir ${gameName}`}
      >
        <Gift />
        Je l&apos;offre
      </Button>
    );
  }

  return (
    <form
      className="flex w-full flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await reserveAction(shareCode, { gameId, name });
          if (!r.ok) return void toast.error(r.error);
          saveName(name);
          setOpen(false);
          toast.success(`${gameName} est réservé pour toi.`);
        });
      }}
    >
      <label className="min-w-0 flex-1 space-y-1">
        <span className="block text-xs font-medium text-muted-foreground">Ton prénom</span>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={30}
          autoFocus
          autoComplete="given-name"
          placeholder="Ex. Marie"
        />
      </label>
      <Button type="submit" disabled={pending || name.trim() === ""}>
        {pending ? <Loader2 className="animate-spin" /> : <Gift />}
        Réserver
      </Button>
      <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
        Plus tard
      </Button>
    </form>
  );
}
