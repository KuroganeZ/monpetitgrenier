// « Je m'en suis séparé » : menu ⋯ de la fiche, avec confirmation. Rien ne
// se perd, mais le jeu quitte les soirées à venir : on prévient avant.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackageOpen } from "lucide-react";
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

type Result = { ok: true } | { ok: false; error: string };

export type PartedAction = (gameId: string) => Promise<Result>;

type Props = {
  gameId: string;
  gameName: string;
  hasExtensions: boolean;
  action: PartedAction;
};

export function PartGameDialog({
  gameId,
  gameName,
  hasExtensions,
  action,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await action(gameId);
      setOpen(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${gameName} a quitté le grenier`);
      router.push("/listes?liste=partis");
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <PackageOpen />
        Je m&apos;en suis séparé
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Te séparer de ce jeu ?</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{gameName}</span>{" "}
              quitte ta ludothèque et les soirées à venir
              {hasExtensions ? ", avec ses extensions" : ""}. Ses parties et ses
              classements restent, et tu pourras le faire revenir.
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
            <Button onClick={handleConfirm} disabled={isPending}>
              {isPending ? <Loader2 className="animate-spin" /> : null}
              Oui, il part
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
