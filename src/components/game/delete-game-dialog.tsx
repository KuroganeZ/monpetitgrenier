// Bouton "Supprimer" + dialog de confirmation pour un jeu.
//
// Dialog contrôlé en state (open / setOpen). Pas de DialogTrigger : on
// utilise le Button directement pour ouvrir, ce qui évite la gymnastique
// asChild / render du composant Trigger.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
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

export type DeleteGameAction = (
  id: string,
) => Promise<{ ok: true } | { ok: false; reason: string }>;

type Props = {
  gameId: string;
  gameName: string;
  action: DeleteGameAction;
  /**
   * URL où rediriger après une suppression réussie. Par défaut /library,
   * mais une fiche wishlist passera /wishlist.
   */
  redirectAfterDelete?: string;
};

export function DeleteGameDialog({
  gameId,
  gameName,
  action,
  redirectAfterDelete = "/library",
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await action(gameId);
      if (!result.ok) {
        toast.error(result.reason);
        setOpen(false);
        return;
      }
      toast.success("Jeu supprimé");
      setOpen(false);
      router.push(redirectAfterDelete);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant="destructive"
        onClick={() => setOpen(true)}
        disabled={isPending}
      >
        <Trash2 />
        Supprimer
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer ce jeu ?</DialogTitle>
            <DialogDescription>
              Tu vas supprimer{" "}
              <span className="font-medium text-foreground">{gameName}</span> de
              ta bibliothèque. Cette action est irréversible.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="animate-spin" /> : null}
              {isPending ? "Suppression..." : "Oui, supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
