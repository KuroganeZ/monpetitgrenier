// Sélection multiple : ranger tous les jeux choisis au même endroit
// (« étagère salon »), ou vider leur rangement. Les rangements déjà
// utilisés sont proposés pendant la frappe.

"use client";

import { useState } from "react";
import { Eraser, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countGames } from "@/lib/bulk";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rangements déjà utilisés dans la ludothèque, pour les suggestions. */
  places: string[];
  count: number;
  /** Chaîne vide = retirer le rangement. */
  onApply: (place: string) => void;
};

export function BulkStorageDialog({
  open,
  onOpenChange,
  places,
  count,
  onApply,
}: Props) {
  const [place, setPlace] = useState("");

  function apply(value: string) {
    onApply(value);
    onOpenChange(false);
    setPlace("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet>
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Rangement pour {countGames(count)}</DialogTitle>
          <DialogDescription>Où sont rangées ces boîtes ?</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-2 px-4 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (place.trim()) apply(place);
          }}
        >
          <Label htmlFor="bulk-storage">Rangement</Label>
          <Input
            id="bulk-storage"
            list="bulk-storage-places"
            value={place}
            maxLength={120}
            placeholder="Étagère salon, placard couloir…"
            onChange={(e) => setPlace(e.target.value)}
          />
          <datalist id="bulk-storage-places">
            {places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </form>

        <div className="flex gap-2 border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => apply("")}
          >
            <Eraser />
            Vider
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!place.trim()}
            onClick={() => apply(place)}
          >
            <MapPin />
            Ranger
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
