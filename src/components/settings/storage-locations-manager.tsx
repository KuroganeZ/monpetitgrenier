// Rangements utilisés par les jeux (Paramètres → Ludothèque) : la liste,
// avec le nombre de jeux de chacun, et le renommage en ligne.
//
// Renommer vers un rangement qui existe déjà, c'est fusionner les deux
// (cf. lib/storage-locations.ts) : on prévient avant, avec
// window.confirm comme pour la suppression d'un tag.
//
// Pas de suppression ici : vider le rangement de quelques jeux se fait
// par la sélection multiple de la ludothèque.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Edit, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countGames } from "@/lib/bulk";
import {
  planStorageRename,
  type StorageLocation,
} from "@/lib/storage-locations";

type RenameResult =
  | { ok: true; kind: "same" | "rename" | "merge"; target: string; moved: number }
  | { ok: false; error: string };

type Props = {
  locations: StorageLocation[];
  renameAction: (input: { from: string; to: string }) => Promise<RenameResult>;
};

export function StorageLocationsManager({ locations, renameAction }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  function startEdit(name: string) {
    setEditing(name);
    setDraft(name);
  }

  function handleRename(from: string) {
    const to = draft.trim();
    if (to === "") return;

    const plan = planStorageRename(locations, from, to);
    if (plan.kind === "same") {
      setEditing(null);
      return;
    }
    if (
      plan.kind === "merge" &&
      !window.confirm(
        `« ${plan.target} » existe déjà (${countGames(plan.targetCount)}). Y ranger aussi les jeux de « ${from} » ? Les deux rangements n'en feront plus qu'un.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await renameAction({ from, to });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.kind === "merge"
          ? `${countGames(result.moved)} ${
              result.moved > 1 ? "rejoignent" : "rejoint"
            } « ${result.target} »`
          : `Rangement renommé en « ${result.target} »`,
      );
      setEditing(null);
      router.refresh();
    });
  }

  if (locations.length === 0) {
    return (
      <p className="rounded-lg border border-dashed bg-muted/30 p-6 text-center text-sm italic text-muted-foreground">
        Aucun rangement pour l&apos;instant. Indique-le sur la fiche d&apos;un
        jeu, ou pour plusieurs jeux d&apos;un coup par la sélection multiple.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {locations.map((loc) => (
        <li key={loc.name} className="flex items-center gap-1 px-3 py-2">
          {editing === loc.name ? (
            <>
              <Input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleRename(loc.name);
                  } else if (e.key === "Escape") {
                    setEditing(null);
                  }
                }}
                autoFocus
                maxLength={120}
                disabled={isPending}
                aria-label={`Nouveau nom pour « ${loc.name} »`}
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => handleRename(loc.name)}
                disabled={isPending || draft.trim() === ""}
                aria-label="Valider le nouveau nom"
              >
                {isPending ? <Loader2 className="animate-spin" /> : <Check />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing(null)}
                disabled={isPending}
                aria-label="Annuler"
              >
                <X />
              </Button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 text-sm">{loc.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {countGames(loc.count)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => startEdit(loc.name)}
                disabled={isPending}
                aria-label={`Renommer « ${loc.name} »`}
              >
                <Edit />
              </Button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
