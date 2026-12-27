// Bouton "Supprimer" + dialog de confirmation pour un jeu.
//
// Dialog contrôlé et déclencheur Base UI : après Annuler ou Échap,
// le focus revient à l’action d’origine ; à l’ouverture, focus sur Annuler.

"use client";

import { useRef, useState, useTransition } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";

export type DeleteGameAction = (
  id: string,
) => Promise<{ ok: true } | { ok: false; reason: string }>;

type Props = {
  gameId: string;
  gameName: string;
  action: DeleteGameAction;
  /**
   * URL où rediriger après une suppression réussie. Par défaut /library.
   */
  redirectAfterDelete?: string;
};

export function DeleteGameDialog({
  gameId,
  gameName,
  action,
  redirectAfterDelete = "/",
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="destructive" />}
        disabled={isPending}
      >
        <Trash2 />
        Supprimer
      </DialogTrigger>

      <DialogContent initialFocus={cancel}>
        <DialogHeader>
          <DialogTitle>Supprimer ce jeu ?</DialogTitle>
          <DialogDescription>
            Tu vas supprimer{" "}
            <span className="font-medium text-foreground">{gameName}</span> de
            ta ludothèque. Cette action est irréversible.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            ref={cancel}
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Annuler
          </Button>
          <Button
            type="button"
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
  );
}
