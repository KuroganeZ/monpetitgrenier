// Gestionnaire des tags de jeux : 4 sections par catégorie, ajout +
// edit inline + delete, et bouton pour charger les 56 tags par défaut.
//
// Édition inline : on bascule une ligne en mode édition (input name +
// select catégorie + input emoji, Save / Annuler).
// Suppression : confirmation simple via window.confirm.
// Seed : confirmation explicite avec compteur car DESTRUCTIF.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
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
  seedDefaultsAction: () => Promise<
    ActionResult & { count?: number }
  >;
};

export function GameTypesManager({
  types,
  createAction,
  updateAction,
  deleteAction,
  seedDefaultsAction,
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

  function handleSeed() {
    const msg = `⚠️ Cette action va SUPPRIMER tous tes tags existants (${types.length}) et les remplacer par les 56 tags par défaut classés en 4 catégories.\n\nLes associations entre tes jeux et leurs tags actuels seront perdues — il faudra re-tagger tes jeux manuellement.\n\nContinuer ?`;
    if (!window.confirm(msg)) return;

    setPendingId("seed");
    startTransition(async () => {
      const result = await seedDefaultsAction();
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${result.count ?? 0} tags par défaut chargés`);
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
      {/* Bouton seed (haut de zone, action utilitaire séparée) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="text-sm">
          <p className="font-medium">Tags par défaut</p>
          <p className="text-xs text-muted-foreground">
            Recharger les 56 tags pré-configurés en 4 catégories
            (destructif — supprime tes tags actuels).
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSeed}
          disabled={isPending}
        >
          {pendingId === "seed" ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Download />
          )}
          Charger les défauts
        </Button>
      </div>

      {/* Formulaire d'ajout */}
      <div className="space-y-2 rounded-lg bg-card shadow-xs p-3">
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
          Aucun tag pour le moment. Charge les défauts ou crée-en
          ci-dessus.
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
                <ul className="divide-y rounded-lg bg-card shadow-xs">
                  {tagsInCat.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center gap-2 px-4 py-3"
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
                          <TagBadge tag={t} />
                          <span className="ml-auto text-xs text-muted-foreground">
                            {t.gameCount} jeu
                            {t.gameCount > 1 ? "x" : ""}
                          </span>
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
