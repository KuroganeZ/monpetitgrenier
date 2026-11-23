// « Fixer cette date » : clôt le sondage, avec confirmation. Les réponses
// deviennent des présences et le sondage disparaît : on prévient avant.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Loader2 } from "lucide-react";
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

export type FixDateAction = (
  nightId: string,
  optionId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  nightId: string;
  optionId: string;
  dateLabel: string;
  variant: "default" | "outline";
  action: FixDateAction;
};

export function FixDateButton({
  nightId,
  optionId,
  dateLabel,
  variant,
  action,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await action(nightId, optionId);
      setOpen(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Date fixée");
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        className="w-full"
        aria-label={`Fixer cette date : ${dateLabel}`}
        onClick={() => setOpen(true)}
      >
        <CalendarCheck />
        Fixer cette date
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fixer la soirée à cette date ?</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{dateLabel}</span>.
              Les réponses à cette date deviennent les présences, et le
              sondage se ferme. Les invités qui n&apos;y ont pas répondu
              pourront le faire ensuite.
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
              Oui, fixer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
