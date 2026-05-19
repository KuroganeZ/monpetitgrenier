// Gestionnaire des types de jeux : liste + ajout + edit inline + delete.
//
// Édition : on bascule une ligne en mode édition (input + Save / Annuler).
// Suppression : confirmation simple via window.confirm (pour un MVP perso).

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Edit, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GameTypeWithCount } from "@/server/game-types";

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  types: GameTypeWithCount[];
  createAction: (input: { name: string }) => Promise<ActionResult>;
  updateAction: (
    id: string,
    input: { name: string },
  ) => Promise<ActionResult>;
  deleteAction: (id: string) => Promise<ActionResult>;
};

export function GameTypesManager({
  types,
  createAction,
  updateAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  function handleCreate() {
    const name = newName.trim();
    if (name === "") return;
    setPendingId("create");
    startTransition(async () => {
      const result = await createAction({ name });
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Type « ${name} » créé`);
      setNewName("");
      router.refresh();
    });
  }

  function startEdit(t: GameTypeWithCount) {
    setEditingId(t.id);
    setEditingName(t.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName("");
  }

  function handleUpdate(id: string) {
    const name = editingName.trim();
    if (name === "") return;
    setPendingId(id);
    startTransition(async () => {
      const result = await updateAction(id, { name });
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Type mis à jour");
      setEditingId(null);
      router.refresh();
    });
  }

  function handleDelete(t: GameTypeWithCount) {
    const msg =
      t.gameCount > 0
        ? `« ${t.name} » est utilisé par ${t.gameCount} jeu${
            t.gameCount > 1 ? "x" : ""
          }. Le supprimer va laisser ces jeux sans type. Continuer ?`
        : `Supprimer le type « ${t.name} » ?`;
    if (!window.confirm(msg)) return;

    setPendingId(t.id);
    startTransition(async () => {
      const result = await deleteAction(t.id);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Type « ${t.name} » supprimé`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* Formulaire d'ajout */}
      <div className="flex gap-2">
        <Input
          type="text"
          placeholder="Nouveau type (ex: Famille, Stratégie, Coop...)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCreate();
            }
          }}
          maxLength={50}
          disabled={isPending}
        />
        <Button
          type="button"
          onClick={handleCreate}
          disabled={isPending || newName.trim() === ""}
        >
          {pendingId === "create" ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Plus />
          )}
          Ajouter
        </Button>
      </div>

      {/* Liste des types */}
      {types.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-muted/30 p-6 text-center text-sm italic text-muted-foreground">
          Aucun type pour le moment. Crée-en un ci-dessus.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {types.map((t) => (
            <li key={t.id} className="flex items-center gap-2 px-4 py-3">
              {editingId === t.id ? (
                <>
                  <Input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleUpdate(t.id);
                      } else if (e.key === "Escape") {
                        cancelEdit();
                      }
                    }}
                    autoFocus
                    maxLength={50}
                    disabled={isPending}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleUpdate(t.id)}
                    disabled={isPending || editingName.trim() === ""}
                  >
                    {pendingId === t.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Check />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={cancelEdit}
                    disabled={isPending}
                  >
                    <X />
                  </Button>
                </>
              ) : (
                <>
                  <span className="flex-1 font-medium">{t.name}</span>
                  <Badge variant="secondary" className="font-normal">
                    {t.gameCount} jeu{t.gameCount > 1 ? "x" : ""}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => startEdit(t)}
                    disabled={isPending}
                  >
                    <Edit />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(t)}
                    disabled={isPending}
                  >
                    {pendingId === t.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Trash2 />
                    )}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
