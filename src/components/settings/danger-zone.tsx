// Zone sensible des Paramètres : les actions qui détruisent des données,
// mises à part en bas de page pour qu'on ne les déclenche pas en passant.
// Pour l'instant une seule : recharger les tags par défaut.
//
// Confirmation dans une fenêtre qui dit précisément ce qui sera perdu,
// plutôt qu'un window.confirm.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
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

type Props = {
  /** Nombre de tags actuels, tous supprimés par le rechargement. */
  tagCount: number;
  seedDefaultsAction: () => Promise<
    { ok: true; count?: number } | { ok: false; error: string }
  >;
};

export function DangerZone({ tagCount, seedDefaultsAction }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Le nombre lu à l'ouverture : sinon, pendant que la fenêtre se ferme,
  // le texte afficherait déjà les 56 nouveaux tags.
  const [countAtOpen, setCountAtOpen] = useState(tagCount);
  const [isPending, startTransition] = useTransition();

  function handleSeed() {
    startTransition(async () => {
      const result = await seedDefaultsAction();
      setOpen(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${result.count ?? 0} tags par défaut chargés`);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56 text-sm">
          <p className="font-medium">Recharger les tags par défaut</p>
          <p className="text-muted-foreground">
            Remplace tes tags par les 56 tags d&apos;origine, classés en 4
            catégories.
          </p>
        </div>
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            setCountAtOpen(tagCount);
            setOpen(true);
          }}
        >
          <RotateCcw />
          Recharger
        </Button>
      </div>

      <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recharger les tags par défaut ?</DialogTitle>
            <DialogDescription>
              {countAtOpen > 0 ? (
                <>
                  Tes {countAtOpen} tag{countAtOpen > 1 ? "s" : ""} actuel
                  {countAtOpen > 1 ? "s" : ""} seront supprimés, avec leurs liens
                  vers tes jeux : il faudra les re-tagger à la main.
                </>
              ) : (
                <>Les 56 tags par défaut seront créés.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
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
              onClick={handleSeed}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              Recharger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
