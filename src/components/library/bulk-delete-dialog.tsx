// Sélection multiple : confirmer la suppression des jeux choisis. Seule
// action en lot qui demande une confirmation : elle ne se rattrape pas.

"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { countGames } from "@/lib/bulk";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  onConfirm: () => void;
};

export function BulkDeleteDialog({
  open,
  onOpenChange,
  count,
  onConfirm,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Supprimer {countGames(count)} ?</DialogTitle>
          <DialogDescription>
            Ils quittent la ludothèque pour de bon, avec leurs notes et leurs
            parties. Les jeux présents dans une soirée sont gardés, pour ne pas
            réécrire l&apos;historique.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Annuler
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            <Trash2 />
            Supprimer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
