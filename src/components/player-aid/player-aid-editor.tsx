// Éditeur d'aide de jeu (slice 2). Formulaires par section (RHF +
// useFieldArray), pas de JSON brut. Champs optionnels rares (cost/prereq/
// limit) laissés à la V2 pour garder le formulaire simple.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  ActionCategory,
  PlayerAid,
} from "@/lib/validation/player-aid";

type SaveResult = { ok: true } | { ok: false; error: string };

type FormValues = {
  pitch: string;
  objective: string;
  tableNotes: string; // une note par ligne
  turnOrder: { title: string; summary: string; detail: string }[];
  actions: {
    name: string;
    category: ActionCategory;
    effect: string;
    commonMistake: string;
  }[];
  faq: { q: string; a: string }[];
};

const CATEGORIES: { value: ActionCategory; label: string }[] = [
  { value: "principale", label: "Principale" },
  { value: "bonus", label: "Bonus" },
  { value: "gratuite", label: "Gratuite" },
  { value: "reaction", label: "Réaction" },
  { value: "finDeTour", label: "Fin de tour" },
];

function toDefaults(aid: PlayerAid | null): FormValues {
  return {
    pitch: aid?.pitch ?? "",
    objective: aid?.objective ?? "",
    tableNotes: (aid?.tableNotes ?? []).join("\n"),
    turnOrder: (aid?.turnOrder ?? []).map((s) => ({
      title: s.title,
      summary: s.summary,
      detail: s.detail ?? "",
    })),
    actions: (aid?.actions ?? []).map((a) => ({
      name: a.name,
      category: a.category,
      effect: a.effect,
      commonMistake: a.commonMistake ?? "",
    })),
    faq: (aid?.faq ?? []).map((f) => ({ q: f.q, a: f.a })),
  };
}

/** FormValues → PlayerAid : trim, drop des lignes vides, "" → undefined. */
function toPayload(v: FormValues): PlayerAid {
  const s = (x: string) => x.trim();
  const opt = (x: string) => (x.trim() ? x.trim() : undefined);
  const notes = v.tableNotes
    .split("\n")
    .map((n) => n.trim())
    .filter(Boolean);
  return {
    pitch: opt(v.pitch),
    objective: opt(v.objective),
    turnOrder: v.turnOrder
      .map((t) => ({ title: s(t.title), summary: s(t.summary), detail: opt(t.detail) }))
      .filter((t) => t.title || t.summary),
    actions: v.actions
      .map((a) => ({
        name: s(a.name),
        category: a.category,
        effect: s(a.effect),
        commonMistake: opt(a.commonMistake),
      }))
      .filter((a) => a.name || a.effect),
    faq: v.faq.map((f) => ({ q: s(f.q), a: s(f.a) })).filter((f) => f.q || f.a),
    tableNotes: notes.length ? notes : undefined,
  };
}

export function PlayerAidEditor({
  gameId,
  gameName,
  aid,
  action,
}: {
  gameId: string;
  gameName: string;
  aid: PlayerAid | null;
  action: (gameId: string, payload: PlayerAid) => Promise<SaveResult>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<FormValues>({ defaultValues: toDefaults(aid) });
  const { register, control, handleSubmit } = form;

  const turn = useFieldArray({ control, name: "turnOrder" });
  const acts = useFieldArray({ control, name: "actions" });
  const faq = useFieldArray({ control, name: "faq" });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const r = await action(gameId, toPayload(values));
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Aide de jeu enregistrée.");
      router.push(`/library/${gameId}`);
      router.refresh();
    });
  }

  const rowCls = "rounded-lg border bg-card p-3 space-y-2";
  const sectionCls = "space-y-3";
  const headCls =
    "text-sm font-medium uppercase tracking-wide text-muted-foreground";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Aide de jeu — {gameName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Un rappel rapide pour la table. Laisse une section vide si tu n&apos;en
          as pas besoin.
        </p>
      </div>

      {/* Pitch / but */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="pitch">Pitch</Label>
          <Input id="pitch" placeholder="En une phrase" {...register("pitch")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="objective">But du jeu</Label>
          <Input id="objective" {...register("objective")} />
        </div>
      </div>

      {/* Ordre du tour */}
      <div className={sectionCls}>
        <h2 className={headCls}>Ordre du tour</h2>
        {turn.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Titre de l'étape" {...register(`turnOrder.${i}.title`)} />
            <Input placeholder="Résumé court" {...register(`turnOrder.${i}.summary`)} />
            <Textarea placeholder="Détail (optionnel)" {...register(`turnOrder.${i}.detail`)} />
            <RemoveButton onClick={() => turn.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une étape" onClick={() => turn.append({ title: "", summary: "", detail: "" })} />
      </div>

      {/* Actions */}
      <div className={sectionCls}>
        <h2 className={headCls}>Actions</h2>
        {acts.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Nom de l'action" {...register(`actions.${i}.name`)} />
            <select
              className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              {...register(`actions.${i}.category`)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <Textarea placeholder="Effet" {...register(`actions.${i}.effect`)} />
            <Input placeholder="Erreur fréquente (optionnel)" {...register(`actions.${i}.commonMistake`)} />
            <RemoveButton onClick={() => acts.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une action" onClick={() => acts.append({ name: "", category: "principale", effect: "", commonMistake: "" })} />
      </div>

      {/* FAQ */}
      <div className={sectionCls}>
        <h2 className={headCls}>FAQ / erreurs fréquentes</h2>
        {faq.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Question" {...register(`faq.${i}.q`)} />
            <Textarea placeholder="Réponse" {...register(`faq.${i}.a`)} />
            <RemoveButton onClick={() => faq.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une question" onClick={() => faq.append({ q: "", a: "" })} />
      </div>

      {/* Rappels mode table */}
      <div className="space-y-1.5">
        <Label htmlFor="tableNotes">Rappels « mode table » (une par ligne)</Label>
        <Textarea id="tableNotes" rows={3} {...register("tableNotes")} />
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/library/${gameId}`)}
          disabled={isPending}
        >
          Annuler
        </Button>
      </div>
    </form>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      <Plus className="size-4" />
      {label}
    </Button>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-destructive"
    >
      <Trash2 className="size-3.5" aria-hidden />
      Retirer
    </button>
  );
}
