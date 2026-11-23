// « Rendu ✓ » : le jeu prêté est revenu sur l'étagère. Sur la fiche du jeu
// (menu ⋯) et dans Mes listes → Prêts.
//
// Une petite fenêtre demande si quelque chose manque : c'est au retour, la
// boîte en main, qu'on s'en aperçoit. La note reste facultative, et
// « Rendu » suffit si tout est là.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type ReturnLoanAction = (
  loanId: string,
  note?: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  loanId: string;
  gameName: string;
  action: ReturnLoanAction;
  /** Libellé visible ; le nom lu cite toujours le jeu. */
  label?: string;
};

export function ReturnLoanButton({
  loanId,
  gameName,
  action,
  label = "Rendu",
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();
  const noteId = `retour-${loanId}`;

  function handleConfirm() {
    startTransition(async () => {
      const result = await action(loanId, note);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      toast.success(`${gameName} est de retour sur l'étagère`);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={isPending}
        // Le nom lu commence par le libellé visible (WCAG 2.5.3), puis cite
        // le jeu : dans une liste, plusieurs « Rendu » ne se distinguent pas.
        aria-label={`${label} : ${gameName} est revenu`}
        className="shrink-0"
      >
        <Check />
        {label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{gameName} est revenu</DialogTitle>
            <DialogDescription>
              Tout est là ? Si quelque chose manque ou est abîmé, note-le :
              tu le retrouveras sur la fiche du jeu.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={noteId}>Note (facultative)</Label>
            <Textarea
              id={noteId}
              rows={2}
              maxLength={200}
              placeholder="Manque 2 cartes, boîte abîmée…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button onClick={handleConfirm} disabled={isPending}>
              {isPending ? <Loader2 className="animate-spin" /> : <Check />}
              Rendu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
