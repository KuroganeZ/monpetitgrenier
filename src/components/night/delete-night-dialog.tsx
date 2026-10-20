// Bouton "Supprimer" + dialog de confirmation pour une soirée.
// La suppression cascade sur participants / nightGames / votes.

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

export type DeleteNightAction = (
  id: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  nightId: string;
  nightTitle: string;
  action: DeleteNightAction;
};

export function DeleteNightDialog({ nightId, nightTitle, action }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await action(nightId);
      if (!result.ok) {
        toast.error(result.error);
        setOpen(false);
        return;
      }
      toast.success("Soirée supprimée");
      setOpen(false);
      router.push("/nights");
      router.refresh();
    });
  }

  return (
    <>
      {/* Icône seule sur téléphone : les trois actions de l'en-tête
          (Éditer, Refaire, Supprimer) tiennent alors sur une ligne. */}
      <Button
        variant="destructive"
        onClick={() => setOpen(true)}
        disabled={isPending}
        aria-label="Supprimer la soirée"
        title="Supprimer la soirée"
      >
        <Trash2 />
        <span className="hidden sm:inline">Supprimer</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer cette soirée ?</DialogTitle>
            <DialogDescription>
              Tu vas supprimer{" "}
              <span className="font-medium text-foreground">{nightTitle}</span>.
              Les participants, les jeux proposés et les votes seront aussi
              supprimés. Cette action est irréversible.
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
