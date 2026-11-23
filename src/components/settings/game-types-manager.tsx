// Gestionnaire des tags de jeux : 4 sections par catégorie, ajout +
// edit inline + delete. Le rechargement des tags par défaut, destructif,
// est à part, dans la zone sensible des Paramètres (danger-zone.tsx).
//
// Édition inline : on bascule une ligne en mode édition (input name +
// select catégorie + input emoji, Save / Annuler).
// Suppression : confirmation simple via window.confirm.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Edit,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { GameTypeCategory } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TagBadge } from "@/components/game/tag-badge";
import {
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/lib/default-game-types";
import type { GameTypeWithCount } from "@/server/game-types";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Libellés des catégories pour le bouton de la liste déroulante. */
const CATEGORY_ITEMS = CATEGORY_ORDER.map((cat) => ({
  value: cat,
  label: `${CATEGORY_EMOJIS[cat]} ${CATEGORY_LABELS[cat]}`,
}));

type TagInput = {
  name: string;
  category: GameTypeCategory;
  emoji: string;
};

type Props = {
  types: GameTypeWithCount[];
  createAction: (input: TagInput) => Promise<ActionResult>;
  updateAction: (
    id: string,
    input: TagInput,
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
  const [pendingId, setPendingId] = useState<string | null>(null);

  // État du form d'ajout (visible en haut, toujours).
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<GameTypeCategory>("TYPE");
  const [newEmoji, setNewEmoji] = useState("");

  // État d'édition inline (un seul tag à la fois).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingCategory, setEditingCategory] =
    useState<GameTypeCategory>("TYPE");
  const [editingEmoji, setEditingEmoji] = useState("");

  function handleCreate() {
    const name = newName.trim();
    if (name === "") return;
    setPendingId("create");
    startTransition(async () => {
      const result = await createAction({
        name,
        category: newCategory,
        emoji: newEmoji.trim(),
      });
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Tag « ${name} » créé`);
      setNewName("");
      setNewEmoji("");
      // On laisse newCategory tel quel : pratique pour enchaîner les
      // créations dans la même catégorie.
      router.refresh();
    });
  }

  function startEdit(t: GameTypeWithCount) {
    setEditingId(t.id);
    setEditingName(t.name);
    setEditingCategory(t.category);
    setEditingEmoji(t.emoji ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName("");
    setEditingEmoji("");
  }

  function handleUpdate(id: string) {
    const name = editingName.trim();
    if (name === "") return;
    setPendingId(id);
    startTransition(async () => {
      const result = await updateAction(id, {
        name,
        category: editingCategory,
        emoji: editingEmoji.trim(),
      });
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Tag mis à jour");
      setEditingId(null);
      router.refresh();
    });
  }

  function handleDelete(t: GameTypeWithCount) {
    const msg =
      t.gameCount > 0
        ? `« ${t.name} » est utilisé par ${t.gameCount} jeu${
            t.gameCount > 1 ? "x" : ""
          }. Le supprimer va laisser ces jeux sans ce tag. Continuer ?`
        : `Supprimer le tag « ${t.name} » ?`;
    if (!window.confirm(msg)) return;

    setPendingId(t.id);
    startTransition(async () => {
      const result = await deleteAction(t.id);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Tag « ${t.name} » supprimé`);
      router.refresh();
    });
  }

  // Groupement par catégorie pour les 4 sections d'affichage.
  const grouped: Record<GameTypeCategory, GameTypeWithCount[]> = {
    TYPE: [],
    MECHANIC: [],
    STYLE: [],
    THEME: [],
  };
  for (const t of types) grouped[t.category].push(t);

  return (
    <div className="space-y-6">
      {/* Formulaire d'ajout */}
      <div className="space-y-2 rounded-lg border p-3">
        <p className="text-sm font-medium">Ajouter un tag</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_5rem_auto]">
          <Input
            type="text"
            placeholder="Nom du tag"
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
          <Select
            value={newCategory}
            onValueChange={(v) => setNewCategory(v as GameTypeCategory)}
            disabled={isPending}
            items={CATEGORY_ITEMS}
          >
            <SelectTrigger aria-label="Catégorie du tag">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_ORDER.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {CATEGORY_EMOJIS[cat]} {CATEGORY_LABELS[cat]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="text"
            placeholder="🎲"
            value={newEmoji}
            onChange={(e) => setNewEmoji(e.target.value)}
            maxLength={8}
            disabled={isPending}
            aria-label="Emoji"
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
      </div>

      {/* Liste — 4 sections par catégorie */}
      {types.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-muted/30 p-6 text-center text-sm italic text-muted-foreground">
          Aucun tag pour le moment. Crée-en ci-dessus, ou recharge les
          tags par défaut dans la zone sensible, en bas de la page.
        </p>
      ) : (
        <div className="space-y-4">
          {CATEGORY_ORDER.map((cat) => {
            const tagsInCat = grouped[cat];
            if (tagsInCat.length === 0) return null;
            return (
              <section key={cat} className="space-y-2">
                <h3 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  <span aria-hidden>{CATEGORY_EMOJIS[cat]}</span>
                  {CATEGORY_LABELS[cat]}
                  <span className="text-xs font-normal normal-case tracking-normal">
                    · {tagsInCat.length} tag
                    {tagsInCat.length > 1 ? "s" : ""}
                  </span>
                </h3>
                <ul className="divide-y rounded-lg border">
                  {tagsInCat.map((t) => (
                    <li
                      key={t.id}
                      // En lecture, une seule ligne : le nom du tag passe à
                      // la ligne plutôt que de renvoyer les boutons dessous.
                      className={
                        editingId === t.id
                          ? "flex flex-wrap items-center gap-2 px-3 py-3"
                          : "flex items-center gap-1 px-3 py-2"
                      }
                    >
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
                          <Select
                            value={editingCategory}
                            onValueChange={(v) =>
                              setEditingCategory(v as GameTypeCategory)
                            }
                            disabled={isPending}
                            items={CATEGORY_ITEMS}
                          >
                            <SelectTrigger aria-label="Catégorie du tag">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORY_ORDER.map((cat) => (
                                <SelectItem key={cat} value={cat}>
                                  {CATEGORY_EMOJIS[cat]} {CATEGORY_LABELS[cat]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            type="text"
                            value={editingEmoji}
                            onChange={(e) => setEditingEmoji(e.target.value)}
                            maxLength={8}
                            disabled={isPending}
                            placeholder="🎲"
                            aria-label="Emoji"
                            className="w-20"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleUpdate(t.id)}
                            disabled={
                              isPending || editingName.trim() === ""
                            }
                            aria-label={`Enregistrer le tag « ${t.name} »`}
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
                            aria-label="Annuler"
                          >
                            <X />
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1">
                            <TagBadge
                              tag={t}
                              className="h-auto whitespace-normal"
                            />
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {t.gameCount} jeu
                            {t.gameCount > 1 ? "x" : ""}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(t)}
                            disabled={isPending}
                            aria-label={`Modifier le tag « ${t.name} »`}
                          >
                            <Edit />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(t)}
                            disabled={isPending}
                            aria-label={`Supprimer le tag « ${t.name} »`}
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
