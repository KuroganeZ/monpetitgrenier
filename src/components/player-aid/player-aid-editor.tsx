// Éditeur d'aide de jeu (slice 2). Formulaires par section (RHF +
// useFieldArray), pas de JSON brut. Champs optionnels rares (cost/prereq/
// limit) laissés à la V2 pour garder le formulaire simple.

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  hasScoringContent,
  playerAidSchema,
  type ActionCategory,
  type PlayerAid,
} from "@/lib/validation/player-aid";

type SaveResult = { ok: true } | { ok: false; error: string };

type FormValues = {
  pitch: string;
  objective: string;
  tableNotes: string; // une note par ligne
  setup: { title: string; detail: string; perPlayerCount: string }[];
  turnOrder: { title: string; summary: string; detail: string }[];
  actions: {
    name: string;
    category: ActionCategory;
    effect: string;
    cost: string;
    prereq: string;
    limit: string;
    commonMistake: string;
  }[];
  lexicon: { term: string; definition: string; example: string }[];
  icons: { glyph: string; label: string; category: string; meaning: string }[];
  faq: { q: string; a: string }[];
  // Scoring aplati pour le formulaire (lignes multiples en textarea).
  scoringEnd: string; // une condition par ligne
  scoringMain: string;
  scoringBonuses: string; // un bonus par ligne
  scoringTiebreak: string;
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
    setup: (aid?.setup ?? []).map((s) => ({
      title: s.title,
      detail: s.detail ?? "",
      perPlayerCount: s.perPlayerCount ?? "",
    })),
    turnOrder: (aid?.turnOrder ?? []).map((s) => ({
      title: s.title,
      summary: s.summary,
      detail: s.detail ?? "",
    })),
    actions: (aid?.actions ?? []).map((a) => ({
      name: a.name,
      category: a.category,
      effect: a.effect,
      cost: a.cost ?? "",
      prereq: a.prereq ?? "",
      limit: a.limit ?? "",
      commonMistake: a.commonMistake ?? "",
    })),
    lexicon: (aid?.lexicon ?? []).map((l) => ({
      term: l.term,
      definition: l.definition,
      example: l.example ?? "",
    })),
    icons: (aid?.icons ?? []).map((ic) => ({
      glyph: ic.glyph,
      label: ic.label,
      category: ic.category ?? "",
      meaning: ic.meaning,
    })),
    faq: (aid?.faq ?? []).map((f) => ({ q: f.q, a: f.a })),
    scoringEnd: (aid?.scoring?.endConditions ?? []).join("\n"),
    scoringMain: aid?.scoring?.main ?? "",
    scoringBonuses: (aid?.scoring?.bonuses ?? []).join("\n"),
    scoringTiebreak: aid?.scoring?.tiebreak ?? "",
  };
}

function linesOf(s: string): string[] {
  return s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}

/**
 * FormValues → PlayerAid : trim, drop des lignes vides, "" → undefined.
 * Le spread de `original` préserve les clés top-level inconnues tolérées
 * par .passthrough() (champs V2 futurs) — l'éditeur n'écrase que ce qu'il
 * porte réellement.
 */
function toPayload(v: FormValues, original: PlayerAid | null): PlayerAid {
  const s = (x: string) => x.trim();
  const opt = (x: string) => (x.trim() ? x.trim() : undefined);
  const notes = linesOf(v.tableNotes);

  const scoringCandidate = {
    endConditions: linesOf(v.scoringEnd),
    main: s(v.scoringMain),
    bonuses: linesOf(v.scoringBonuses),
    tiebreak: opt(v.scoringTiebreak),
  };
  const hasScoring = hasScoringContent(scoringCandidate);

  return {
    ...original,
    pitch: opt(v.pitch),
    objective: opt(v.objective),
    setup: v.setup
      .map((s2) => ({
        title: s(s2.title),
        detail: opt(s2.detail),
        perPlayerCount: opt(s2.perPlayerCount),
      }))
      .filter((s2) => s2.title),
    turnOrder: v.turnOrder
      .map((t) => ({ title: s(t.title), summary: s(t.summary), detail: opt(t.detail) }))
      .filter((t) => t.title || t.summary),
    actions: v.actions
      .map((a) => ({
        name: s(a.name),
        category: a.category,
        effect: s(a.effect),
        cost: opt(a.cost),
        prereq: opt(a.prereq),
        limit: opt(a.limit),
        commonMistake: opt(a.commonMistake),
      }))
      .filter((a) => a.name || a.effect),
    lexicon: v.lexicon
      .map((l) => ({ term: s(l.term), definition: s(l.definition), example: opt(l.example) }))
      .filter((l) => l.term || l.definition),
    icons: v.icons
      .map((ic) => ({
        glyph: s(ic.glyph),
        label: s(ic.label),
        meaning: s(ic.meaning),
        category: opt(ic.category),
      }))
      .filter((ic) => ic.glyph || ic.label),
    faq: v.faq.map((f) => ({ q: s(f.q), a: s(f.a) })).filter((f) => f.q || f.a),
    scoring: hasScoring
      ? {
          ...scoringCandidate,
          bonuses: scoringCandidate.bonuses.length
            ? scoringCandidate.bonuses
            : undefined,
        }
      : undefined,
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
  // `base` = source des clés top-level tolérées (.passthrough) à préserver au
  // save. Initialisé sur l'aide DB, remplacé par un import éventuel.
  const [base, setBase] = useState<PlayerAid | null>(aid);
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useForm<FormValues>({ defaultValues: toDefaults(aid) });
  const { register, control, handleSubmit } = form;

  async function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // ré-import du même fichier possible
    if (!file) return;
    try {
      const parsed = playerAidSchema.parse(JSON.parse(await file.text()));
      setBase(parsed);
      form.reset(toDefaults(parsed));
      toast.success("Aide importée. Relis puis enregistre.");
    } catch {
      toast.error("Fichier invalide : JSON attendu au format d'une aide de jeu.");
    }
  }

  const setup = useFieldArray({ control, name: "setup" });
  const turn = useFieldArray({ control, name: "turnOrder" });
  const acts = useFieldArray({ control, name: "actions" });
  const lex = useFieldArray({ control, name: "lexicon" });
  const icons = useFieldArray({ control, name: "icons" });
  const faq = useFieldArray({ control, name: "faq" });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const r = await action(gameId, toPayload(values, base));
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Aide de jeu enregistrée.");
      router.push(`/library/${gameId}`);
      router.refresh();
    });
  }

  const rowCls = "rounded-lg bg-card shadow-xs p-3 space-y-2";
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

        <div className="mt-3">
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={onImportFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInput.current?.click()}
          >
            <Upload className="size-4" />
            Importer un fichier
          </Button>
          <details className="mt-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer">Format attendu (JSON)</summary>
            <p className="mt-1">
              Un fichier <code>.json</code> décrivant l&apos;aide :{" "}
              <code>pitch</code>, <code>objective</code>, et les listes{" "}
              <code>setup</code>, <code>turnOrder</code>, <code>actions</code>,{" "}
              <code>lexicon</code>, <code>icons</code>, <code>faq</code>,{" "}
              <code>scoring</code>. L&apos;import remplit ce formulaire sans
              enregistrer : relis, puis clique sur Enregistrer. Astuce : demande
              à un assistant IA de générer ce JSON à partir de la règle du jeu.
            </p>
          </details>
        </div>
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

      {/* Setup */}
      <div className={sectionCls}>
        <h2 className={headCls}>Setup / mise en place</h2>
        {setup.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Étape de mise en place" required {...register(`setup.${i}.title`)} />
            <Textarea placeholder="Détail (optionnel)" {...register(`setup.${i}.detail`)} />
            <Input placeholder="Variante par nb de joueurs (optionnel)" {...register(`setup.${i}.perPlayerCount`)} />
            <RemoveButton onClick={() => setup.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une étape" onClick={() => setup.append({ title: "", detail: "", perPlayerCount: "" })} />
      </div>

      {/* Ordre du tour */}
      <div className={sectionCls}>
        <h2 className={headCls}>Ordre du tour</h2>
        {turn.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Titre de l'étape" required {...register(`turnOrder.${i}.title`)} />
            <Input placeholder="Résumé court" required {...register(`turnOrder.${i}.summary`)} />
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
            <Input placeholder="Nom de l'action" required {...register(`actions.${i}.name`)} />
            {/* Controller : le Select de Base UI n'émet pas d'évènement
                change natif, register() ne peut donc pas s'y brancher. */}
            <Controller
              control={control}
              name={`actions.${i}.category`}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => field.onChange(v)}
                  items={CATEGORIES.map((c) => ({
                    value: c.value,
                    label: c.label,
                  }))}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-label="Catégorie de l'action"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <Textarea placeholder="Effet" required {...register(`actions.${i}.effect`)} />
            <div className="grid gap-2 sm:grid-cols-3">
              <Input placeholder="Coût (optionnel)" {...register(`actions.${i}.cost`)} />
              <Input placeholder="Prérequis (optionnel)" {...register(`actions.${i}.prereq`)} />
              <Input placeholder="Limite (optionnel)" {...register(`actions.${i}.limit`)} />
            </div>
            <Input placeholder="Erreur fréquente (optionnel)" {...register(`actions.${i}.commonMistake`)} />
            <RemoveButton onClick={() => acts.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une action" onClick={() => acts.append({ name: "", category: "principale", effect: "", cost: "", prereq: "", limit: "", commonMistake: "" })} />
      </div>

      {/* Lexique */}
      <div className={sectionCls}>
        <h2 className={headCls}>Lexique</h2>
        {lex.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Terme" required {...register(`lexicon.${i}.term`)} />
            <Textarea placeholder="Définition" required {...register(`lexicon.${i}.definition`)} />
            <Input placeholder="Exemple (optionnel)" {...register(`lexicon.${i}.example`)} />
            <RemoveButton onClick={() => lex.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter un terme" onClick={() => lex.append({ term: "", definition: "", example: "" })} />
      </div>

      {/* Icônes */}
      <div className={sectionCls}>
        <h2 className={headCls}>Icônes</h2>
        {icons.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <div className="grid gap-2 sm:grid-cols-[5rem_1fr]">
              <Input placeholder="🌾" required {...register(`icons.${i}.glyph`)} />
              <Input placeholder="Libellé" required {...register(`icons.${i}.label`)} />
            </div>
            <Textarea placeholder="Signification" required {...register(`icons.${i}.meaning`)} />
            <Input placeholder="Catégorie (optionnel)" {...register(`icons.${i}.category`)} />
            <RemoveButton onClick={() => icons.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une icône" onClick={() => icons.append({ glyph: "", label: "", category: "", meaning: "" })} />
      </div>

      {/* Scoring */}
      <div className={sectionCls}>
        <h2 className={headCls}>Score / fin de partie</h2>
        <div className="space-y-2 rounded-lg bg-card shadow-xs p-3">
          <div className="space-y-1.5">
            <Label htmlFor="scoringEnd">Conditions de fin (une par ligne)</Label>
            <Textarea id="scoringEnd" rows={2} {...register("scoringEnd")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scoringMain">Décompte principal</Label>
            <Textarea id="scoringMain" {...register("scoringMain")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scoringBonuses">Bonus / malus (un par ligne)</Label>
            <Textarea id="scoringBonuses" rows={2} {...register("scoringBonuses")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scoringTiebreak">Départage (optionnel)</Label>
            <Input id="scoringTiebreak" {...register("scoringTiebreak")} />
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className={sectionCls}>
        <h2 className={headCls}>FAQ / erreurs fréquentes</h2>
        {faq.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Question" required {...register(`faq.${i}.q`)} />
            <Textarea placeholder="Réponse" required {...register(`faq.${i}.a`)} />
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
