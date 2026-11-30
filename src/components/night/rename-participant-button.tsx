// Renommage d'un invité par l'owner (crayon discret à côté du prénom).
// Sert à corriger une graphie ou désambiguïser des homonymes — le
// leaderboard groupe par nom : renommer = fusionner/scinder les historiques.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Result = { ok: true } | { ok: false; error: string };

export function RenameParticipantButton({
  currentName,
  action,
}: {
  currentName: string;
  /** Server Action déjà bindée (nightId, participantId). */
  action: (input: { name: string }) => Promise<Result>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);
  const [isPending, startTransition] = useTransition();

  function submit() {
    const trimmed = name.trim();
    if (trimmed === "" || trimmed === currentName) {
      setOpen(false);
      return;
    }
    startTransition(async () => {
      const r = await action({ name: trimmed });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Renommé en « ${trimmed} ».`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setName(currentName);
          setOpen(true);
        }}
        // Zone tactile de 32 px autour d'un crayon de 14 : la marge négative
        // garde la ligne aussi compacte qu'avant.
        className="-m-[9px] inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={`Renommer ${currentName}`}
        title="Renommer (corriger la graphie / désambiguïser un homonyme)"
      >
        <Pencil className="size-3.5" aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Renommer {currentName}</DialogTitle>
            <DialogDescription>
              Les classements regroupent par prénom : même prénom = même
              personne. Renomme pour corriger une faute ou distinguer deux
              homonymes (ex. « Marc L. »).
            </DialogDescription>
          </DialogHeader>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
            maxLength={30}
            autoFocus
          />
          <div className="flex gap-2">
            <Button type="button" onClick={submit} disabled={isPending}>
              {isPending ? "…" : "Renommer"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
