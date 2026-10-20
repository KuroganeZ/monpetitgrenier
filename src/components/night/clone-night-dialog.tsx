// Bouton "Refaire cette soirée" + Dialog de choix de date.
//
// Le clic ouvre un Dialog avec un input datetime-local pré-rempli à
// J+30 (suggestion arbitraire mais raisonnable pour une fréquence
// mensuelle). L'utilisateur ajuste, valide → server action clone +
// redirige vers la fiche de la nouvelle soirée.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { dateToLocalInput } from "@/lib/format-date";

export type CloneNightAction = (
  sourceNightId: string,
  newDateIso: string,
) => Promise<{ ok: true; newId: string } | { ok: false; error: string }>;

type Props = {
  sourceNightId: string;
  sourceTitle: string;
  /** Date originale, utilisée comme base pour suggérer la nouvelle date. */
  sourceDate: Date;
  action: CloneNightAction;
};

/**
 * Suggère une date par défaut : date source + 30 jours (à la même heure).
 * Si cette date est dans le passé (cas d'une vieille soirée), on prend
 * "maintenant + 7 jours" à la place.
 */
function defaultNewDate(sourceDate: Date): Date {
  const candidate = new Date(sourceDate);
  candidate.setDate(candidate.getDate() + 30);
  if (candidate.getTime() < Date.now()) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 7);
    return fallback;
  }
  return candidate;
}

export function CloneNightDialog({
  sourceNightId,
  sourceTitle,
  sourceDate,
  action,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [dateValue, setDateValue] = useState(() =>
    dateToLocalInput(defaultNewDate(sourceDate)),
  );

  function handleOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    // À l'ouverture, on recalcule la suggestion (au cas où plusieurs
    // jours se sont écoulés entre la dernière ouverture et celle-ci).
    if (nextOpen) {
      setDateValue(dateToLocalInput(defaultNewDate(sourceDate)));
    }
  }

  function handleSubmit() {
    if (!dateValue) return;
    // L'input datetime-local renvoie "YYYY-MM-DDTHH:mm" interprété en
    // local. On convertit en Date (qui sera ensuite sérialisée en ISO).
    const newDate = new Date(dateValue);
    if (Number.isNaN(newDate.getTime())) {
      toast.error("Date invalide");
      return;
    }

    startTransition(async () => {
      const result = await action(sourceNightId, newDate.toISOString());
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Soirée clonée — bonne organisation !");
      setOpen(false);
      router.push(`/nights/${result.newId}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => handleOpen(true)}
        disabled={isPending}
        title="Refaire cette soirée"
      >
        <Copy />
        Refaire
      </Button>

      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refaire « {sourceTitle} »</DialogTitle>
            <DialogDescription>
              On copie le titre, le lieu, la description et les jeux
              proposés. Les invités, votes et notes restent attachés à la
              soirée d&apos;origine — chacun re-RSVP sur la nouvelle.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label
              htmlFor="clone-date"
              className="text-sm font-medium"
            >
              Date de la nouvelle soirée
            </label>
            <Input
              id="clone-date"
              type="datetime-local"
              value={dateValue}
              onChange={(e) => setDateValue(e.target.value)}
              disabled={isPending}
            />
          </div>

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
              onClick={handleSubmit}
              disabled={isPending || !dateValue}
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Copy />}
              {isPending ? "Clonage..." : "Cloner la soirée"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
