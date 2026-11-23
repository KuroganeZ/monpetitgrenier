// Bouton « Colonnes » du tableau de la ludothèque : un panneau de cases à
// cocher pour choisir ce que le tableau affiche, à côté du nom du jeu.
//
// Chaque case s'applique tout de suite (comme les filtres) : la Server
// Action écrit le cookie puis redessine l'accueil. La case cochée change
// d'état sans attendre la réponse du serveur (useOptimistic), pour que le
// geste reste instantané.
//
// Les cases elles-mêmes (LibraryColumnsFields) servent aussi telles quelles
// dans Paramètres → Ludothèque.

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Columns3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_LIBRARY_COLUMNS,
  LIBRARY_COLUMNS,
  type LibraryColumn,
} from "@/lib/library-columns";
import { setLibraryColumnsAction } from "@/app/(owner)/library-columns-actions";

type Props = {
  columns: LibraryColumn[];
};

/** Les cases à cocher et « Par défaut », enregistrées à chaque geste. */
export function LibraryColumnsFields({ columns }: Props) {
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(columns);

  function save(next: LibraryColumn[]) {
    startTransition(async () => {
      setShown(next);
      const res = await setLibraryColumnsAction(next);
      if (!res.ok) toast.error(res.error);
    });
  }

  function toggle(id: LibraryColumn, checked: boolean) {
    save(checked ? [...shown, id] : shown.filter((c) => c !== id));
  }

  return (
    <div className="space-y-2">
      <fieldset>
        <legend className="sr-only">Colonnes affichées</legend>
        <div className="grid grid-cols-2 gap-x-3">
          {LIBRARY_COLUMNS.map((col) => (
            <label
              key={col.id}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm"
            >
              <input
                type="checkbox"
                checked={shown.includes(col.id)}
                onChange={(e) => toggle(col.id, e.target.checked)}
                className="size-5 shrink-0 rounded border-input accent-primary"
              />
              <span>{col.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2.5"
        onClick={() => save([...DEFAULT_LIBRARY_COLUMNS])}
      >
        Revenir aux colonnes par défaut
      </Button>
    </div>
  );
}

export function LibraryColumnsPicker({ columns }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Sur la ligne de « Sélectionner » : même bouton discret. Sur
          téléphone, l'icône seule (le nom reste lu par les lecteurs
          d'écran) pour que la ligne tienne. */}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Columns3 />
        <span className="sr-only sm:not-sr-only">Colonnes</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent sheet>
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Colonnes du tableau</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 overflow-y-auto px-4 py-4">
            <p className="text-sm text-muted-foreground">
              Le nom du jeu est toujours affiché. Ce choix est gardé sur cet
              appareil.
            </p>
            <LibraryColumnsFields columns={columns} />
          </div>

          <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
            <Button type="button" onClick={() => setOpen(false)}>
              Terminé
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
