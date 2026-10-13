// Gérer la fiche d'un ami : corriger son prénom, la réunir avec un
// doublon, la retirer du carnet.
//
// Trois gestes rares, rangés en bas de la fiche : on vient ici d'abord
// pour voir ce que quelqu'un a joué, pas pour l'éditer.
//
// Le cas qui justifie l'écran : le carnet est rempli par la saisie des
// scores, donc « Chloé » un soir et « Clo » le suivant font deux fiches.
// Quand un renommage bute sur un prénom déjà pris, on ne s'arrête pas à
// l'erreur — on propose directement la fusion qui résout le problème.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Merge, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayerAvatar } from "@/components/player/player-avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PlayerActionResult } from "@/app/(owner)/amis/actions";

type Friend = { id: string; name: string };

type Props = {
  player: Friend & { playCount: number };
  /** Les autres fiches du carnet, candidates à la fusion. */
  others: Friend[];
  renameAction: (id: string, input: { name: string }) => Promise<PlayerActionResult>;
  mergeAction: (input: {
    sourceId: string;
    targetId: string;
  }) => Promise<PlayerActionResult>;
  deleteAction: (id: string) => Promise<PlayerActionResult>;
};

export function PlayerManage({
  player,
  others,
  renameAction,
  mergeAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(player.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [takenBy, setTakenBy] = useState<Friend | null>(null);

  const [targetId, setTargetId] = useState("");
  const [mergeOpen, setMergeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const target = others.find((o) => o.id === targetId) ?? null;
  const renameChanged = name.trim() !== "" && name.trim() !== player.name;

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!renameChanged) return;
    startTransition(async () => {
      const result = await renameAction(player.id, { name });
      if (!result.ok) {
        setRenameError(result.error);
        setTakenBy(result.takenBy ?? null);
        return;
      }
      setRenameError(null);
      setTakenBy(null);
      toast.success(`C'est noté : ${name.trim()}`);
      router.refresh();
    });
  }

  /** Depuis l'erreur de renommage : préparer la fusion vers la fiche existante. */
  function proposeMerge(other: Friend) {
    setTargetId(other.id);
    setMergeOpen(true);
  }

  function handleMerge() {
    if (!target) return;
    startTransition(async () => {
      const result = await mergeAction({
        sourceId: player.id,
        targetId: target.id,
      });
      if (!result.ok) {
        // Le refus (« ils ont joué ensemble ») est une information, pas un
        // plantage : on le laisse lisible dans la fenêtre.
        toast.error(result.error);
        setMergeOpen(false);
        return;
      }
      toast.success(`${player.name} a rejoint la fiche de ${target.name}`);
      setMergeOpen(false);
      router.push(`/amis/${target.id}`);
      router.refresh();
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteAction(player.id);
      if (!result.ok) {
        toast.error(result.error);
        setDeleteOpen(false);
        return;
      }
      toast.success(`${player.name} a quitté le carnet`);
      setDeleteOpen(false);
      router.push("/amis");
      router.refresh();
    });
  }

  const parties =
    player.playCount === 1 ? "sa partie" : `ses ${player.playCount} parties`;

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
        Corriger la fiche
      </h2>

      <div className="space-y-5 rounded-xl bg-card shadow-xs p-4">
        {/* ─── Renommer ─────────────────────────────────────────────── */}
        <form onSubmit={handleRename} className="space-y-2">
          <Label htmlFor="player-name">Prénom</Label>
          <div className="flex gap-2">
            <Input
              id="player-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setRenameError(null);
                setTakenBy(null);
              }}
              maxLength={40}
              disabled={isPending}
              autoComplete="off"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={isPending || !renameChanged}
            >
              <Pencil />
              Renommer
            </Button>
          </div>
          {renameError ? (
            <div className="space-y-2 text-sm" role="alert">
              <p className="text-destructive">{renameError}</p>
              {takenBy ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => proposeMerge(takenBy)}
                >
                  <Merge />
                  Fusionner avec {takenBy.name}
                </Button>
              ) : null}
            </div>
          ) : null}
        </form>

        {/* ─── Fusionner ────────────────────────────────────────────── */}
        {others.length > 0 ? (
          <div className="space-y-2 border-t pt-5">
            <Label htmlFor="merge-target">
              C&apos;est la même personne que…
            </Label>
            <div className="flex gap-2">
              {/* Select maison (Base UI) plutôt que le <select> natif : la
                  liste s'affiche à l'identique sur iOS, Android et bureau,
                  en thème sombre comme en clair, et chaque ligne porte le
                  personnage de l'ami — ce qu'un <option> ne sait pas faire. */}
              <Select
                value={targetId}
                onValueChange={(value) => setTargetId(value as string)}
                disabled={isPending}
                // Sans `items`, le bouton afficherait la VALEUR (ici un
                // identifiant) : Base UI ne peut pas deviner le libellé
                // quand l'option contient autre chose que du texte.
                items={others.map((o) => ({ value: o.id, label: o.name }))}
              >
                <SelectTrigger id="merge-target" className="min-w-0 flex-1">
                  <SelectValue placeholder="Choisir un ami" />
                </SelectTrigger>
                <SelectContent>
                  {others.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <PlayerAvatar name={o.name} size={20} />
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                disabled={isPending || !target}
                onClick={() => setMergeOpen(true)}
              >
                <Merge />
                Fusionner
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Pour réunir deux fiches d&apos;une même personne, saisie sous
              deux prénoms.
            </p>
          </div>
        ) : null}

        {/* ─── Retirer ──────────────────────────────────────────────── */}
        <div className="border-t pt-5">
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={isPending}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
            Retirer du carnet
          </Button>
        </div>
      </div>

      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Réunir {player.name} et {target?.name}&nbsp;?
            </DialogTitle>
            <DialogDescription>
              {player.playCount > 0 ? (
                <>
                  {capitalize(parties)}{" "}
                  {player.playCount === 1 ? "passe" : "passent"} sur la fiche de{" "}
                  <span className="font-medium text-foreground">
                    {target?.name}
                  </span>
                  , victoires comprises.{" "}
                </>
              ) : null}
              La fiche « {player.name} » disparaît. On garde le prénom «{" "}
              {target?.name} ».
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMergeOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button onClick={handleMerge} disabled={isPending || !target}>
              {isPending ? <Loader2 className="animate-spin" /> : <Merge />}
              {isPending ? "Fusion…" : "Oui, fusionner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retirer {player.name} du carnet&nbsp;?</DialogTitle>
            <DialogDescription>
              {player.playCount > 0
                ? `Ses scores disparaissent de ${parties} — les parties elles-mêmes restent dans l'historique. `
                : ""}
              Sa venue aux soirées passées n&apos;est pas effacée. C&apos;est
              irréversible.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}
              {isPending ? "Suppression…" : "Oui, retirer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
