// Éditeur d'aide de jeu (slice 2). Formulaires par section (RHF +
// useFieldArray), pas de JSON brut. Champs optionnels rares (cost/prereq/
// limit) laissés à la V2 pour garder le formulaire simple.

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
} from "react-hook-form";
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  ChevronDown,
  Download,
  HelpCircle,
  Lightbulb,
  ListOrdered,
  Loader2,
  Plus,
  Shapes,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  draftHasCard,
  mergeAidDraft,
  replaceAidCard,
  type AidCardId,
} from "@/lib/aid-draft";
import { aidToTemplate, templateFileName } from "@/lib/player-aid-template";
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
type DraftResult =
  | { ok: true; draft: PlayerAid; source: "livret" | "video" }
  | { ok: false; error: string };

type FormValues = {
  pitch: string;
  objective: string;
  explainWin: string;
  explainTurn: string;
  explainEnd: string;
  explainPitfalls: string;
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
  pages: Record<string, string>; // saisie texte, par identifiant de fiche
};

const CATEGORIES: { value: ActionCategory; label: string }[] = [
  { value: "principale", label: "Principale" },
  { value: "bonus", label: "Bonus" },
  { value: "gratuite", label: "Gratuite" },
  { value: "reaction", label: "Réaction" },
  { value: "finDeTour", label: "Fin de tour" },
];

const EXPLAIN_FIELDS = [
  {
    name: "objective",
    label: "Le but",
    placeholder: "Ce qu'on cherche à faire",
  },
  {
    name: "explainWin",
    label: "Comment on gagne",
    placeholder: "Ce qui rapporte, qui l'emporte",
  },
  {
    name: "explainTurn",
    label: "Un tour",
    placeholder: "Ce qu'on fait quand vient son tour",
  },
  {
    name: "explainEnd",
    label: "La fin",
    placeholder: "Ce qui déclenche la fin de partie",
  },
  {
    name: "explainPitfalls",
    label: "Les pièges",
    placeholder: "Ce que tout le monde oublie la première fois",
  },
] as const;

/** « 3 étapes », « 1 étape », ou « vide ». */
function countLabel(count: number, noun: string): string {
  return count === 0 ? "vide" : `${count} ${noun}${count > 1 ? "s" : ""}`;
}

function toDefaults(aid: PlayerAid | null): FormValues {
  return {
    pitch: aid?.pitch ?? "",
    objective: aid?.objective ?? "",
    explainWin: aid?.explain?.win ?? "",
    explainTurn: aid?.explain?.turn ?? "",
    explainEnd: aid?.explain?.end ?? "",
    explainPitfalls: aid?.explain?.pitfalls ?? "",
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
    pages: Object.fromEntries(
      Object.entries(aid?.pages ?? {}).map(([id, n]) => [id, String(n)]),
    ),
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
    explain: {
      win: opt(v.explainWin),
      turn: opt(v.explainTurn),
      end: opt(v.explainEnd),
      pitfalls: opt(v.explainPitfalls),
    },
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
    pages: Object.fromEntries(
      Object.entries(v.pages ?? {}).flatMap(([id, text]) => {
        const page = Number(text);
        return Number.isInteger(page) && page >= 1 && page <= 2000
          ? [[id, page]]
          : [];
      }),
    ),
  };
}

export function PlayerAidEditor({
  gameId,
  gameName,
  aid,
  action,
  hasRulebook,
  draftSource,
  draftAction,
}: {
  gameId: string;
  gameName: string;
  aid: PlayerAid | null;
  /** Sans livret, demander une page n'aurait aucun sens. */
  hasRulebook: boolean;
  action: (gameId: string, payload: PlayerAid) => Promise<SaveResult>;
  /** Ce que le bot lirait pour un brouillon. null = pas de brouillon. */
  draftSource: "livret" | "video" | null;
  draftAction: (gameId: string, card?: AidCardId) => Promise<DraftResult>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // `base` = source des clés top-level tolérées (.passthrough) à préserver au
  // save. Initialisé sur l'aide DB, remplacé par un import éventuel.
  const [base, setBase] = useState<PlayerAid | null>(aid);
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useForm<FormValues>({ defaultValues: toDefaults(aid) });
  // Une fiche ouverte à la fois. Une nouvelle aide démarre sur la première.
  const [openCard, setOpenCard] = useState<string | null>(
    aid ? null : "explain",
  );
  const { register, control, handleSubmit } = form;

  /** Ce qui est à l'écran, saisies non enregistrées comprises. */
  function onExport() {
    const template = aidToTemplate(toPayload(form.getValues(), base));
    const blob = new Blob([JSON.stringify(template, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = templateFileName(gameName);
    link.click();
    URL.revokeObjectURL(link.href);
  }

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

  const [isDrafting, startDrafting] = useTransition();
  // Les fiches que le bot vient d'écrire, pas encore relues : elles portent
  // une marque « à relire » jusqu'à ce qu'on les termine.
  const [botCards, setBotCards] = useState<AidCardId[]>([]);
  // La fiche que le bot est en train de refaire, et celle dont on attend
  // la confirmation (elle a du contenu : un second toucher la remplace).
  const [redoing, setRedoing] = useState<AidCardId | null>(null);
  const [confirmRedo, setConfirmRedo] = useState<AidCardId | null>(null);

  /** Ce qui est à l'écran, saisies non enregistrées comprises. */
  function currentAid(): PlayerAid {
    return playerAidSchema.parse(toPayload(form.getValues(), base));
  }

  /**
   * Fait rédiger un brouillon par le bot et le pose dans le formulaire,
   * sans rien écraser : seuls les champs et les listes vides sont remplis
   * (cf. mergeAidDraft). Rien n'est enregistré.
   */
  function onDraft() {
    startDrafting(async () => {
      const result = await draftAction(gameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { aid: merged, cards } = mergeAidDraft(currentAid(), result.draft);
      if (cards.length === 0) {
        toast.info("Rien à ajouter : toutes les fiches sont déjà remplies.");
        return;
      }
      setBase(merged);
      form.reset(toDefaults(merged));
      setBotCards((marked) => [...new Set([...marked, ...cards])]);
      setOpenCard("explain");
      toast.success(
        `Brouillon posé sur ${cards.length} fiche${cards.length > 1 ? "s" : ""}. Relis, puis enregistre.`,
      );
    });
  }

  /**
   * Fait refaire UNE fiche par le bot, et la remplace. Si elle a déjà du
   * contenu, un premier toucher demande confirmation.
   */
  function onRedoCard(card: AidCardId) {
    if (confirmRedo !== card && draftHasCard(currentAid(), card)) {
      setConfirmRedo(card);
      return;
    }
    setConfirmRedo(null);
    setRedoing(card);
    startDrafting(async () => {
      const result = await draftAction(gameId, card);
      setRedoing(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (!draftHasCard(result.draft, card)) {
        toast.info("Le bot n'a rien trouvé pour cette fiche. Elle n'a pas changé.");
        return;
      }
      const next = replaceAidCard(currentAid(), result.draft, card);
      setBase(next);
      form.reset(toDefaults(next));
      setBotCards((marked) => [...new Set([...marked, card])]);
      toast.success("Fiche refaite par le bot. Relis, puis enregistre.");
    });
  }

  /** Ce que le bot apporte à une fiche : la marque « à relire », et le
   *  bouton pour la lui faire refaire. */
  function botTools(card: AidCardId) {
    if (!draftSource) return null;
    const marked = botCards.includes(card);
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-mustard-50 px-3 py-2 dark:bg-mustard-300/10">
        <p className="min-w-40 flex-1 text-xs text-mustard-900 dark:text-mustard-200">
          {marked
            ? "Écrit par le bot, pas encore relu : il peut se tromper."
            : "Pas satisfait de cette fiche ? Le bot peut la refaire, elle seule."}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDrafting}
          onClick={() => onRedoCard(card)}
        >
          {redoing === card ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {redoing === card
            ? "Le bot relit…"
            : confirmRedo === card
              ? "Confirmer : remplacer la fiche"
              : draftSource === "livret"
                ? "Refaire depuis le livret"
                : "Refaire depuis la vidéo"}
        </Button>
      </div>
    );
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

  const rowCls = "rounded-lg bg-muted/50 p-3 space-y-2";

  // Le résumé de chaque fiche suit la saisie.
  const values = useWatch({ control }) as FormValues;
  const explainFilled = [
    values.pitch,
    ...EXPLAIN_FIELDS.map((f) => values[f.name]),
  ].filter((text) => text.trim()).length;
  const explainSummary = explainFilled
    ? `${explainFilled} sur ${EXPLAIN_FIELDS.length + 1}`
    : "vide";
  const scoreSummary =
    values.scoringMain.trim() || values.scoringEnd.trim() ? "remplie" : "vide";

  function pageField(cardId: string) {
    if (!hasRulebook) return null;
    const fieldId = `page-${cardId}`;
    return (
      <div className="flex items-center gap-2">
        <Label htmlFor={fieldId}>Page du livret</Label>
        <Input
          id={fieldId}
          type="number"
          inputMode="numeric"
          min={1}
          className="w-24"
          {...register(`pages.${cardId}`)}
        />
      </div>
    );
  }

  function toggleCard(id: string) {
    setOpenCard((current) => (current === id ? null : id));
  }

  return (
    // noValidate : un champ requis dans une fiche repliée bloquerait
    // l'enregistrement sans rien dire. Les lignes vides sont ignorées.
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-3"
    >
      <div className="mb-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          Aide de jeu — {gameName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ouvre une fiche, remplis-la, passe à la suivante. Celles que tu laisses
          vides n&apos;apparaîtront pas à la table.
        </p>

        {draftSource ? (
          <div className="mt-3 rounded-xl border border-mustard-300 bg-mustard-50 p-3 dark:border-mustard-300/35 dark:bg-mustard-300/10">
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-48 flex-1 text-sm text-mustard-900 dark:text-mustard-200">
                {draftSource === "livret"
                  ? "Le bot peut lire le livret et remplir les fiches encore vides."
                  : "Pas de livret : le bot peut regarder la vidéo de règles et remplir les fiches encore vides."}{" "}
                Ce que tu as déjà écrit n&apos;est jamais remplacé.
              </p>
              <Button type="button" onClick={onDraft} disabled={isDrafting}>
                {isDrafting ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {isDrafting
                  ? "Le bot lit, une à deux minutes…"
                  : draftSource === "livret"
                    ? "Pré-remplir depuis le livret"
                    : "Pré-remplir depuis la vidéo"}
              </Button>
            </div>
            {botCards.length > 0 ? (
              <p
                role="status"
                className="mt-2 flex items-start gap-1.5 text-sm font-medium text-mustard-900 dark:text-mustard-200"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                Brouillon non enregistré. Le bot peut se tromper : relis les
                fiches marquées « à relire »
                {hasRulebook ? " (la page du livret est indiquée)" : ""}, corrige,
                puis enregistre.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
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
          <Button type="button" variant="outline" size="sm" onClick={onExport}>
            <Download className="size-4" />
            Exporter un modèle
          </Button>
          <details className="w-full text-xs text-muted-foreground">
            <summary className="cursor-pointer">Format attendu (JSON)</summary>
            <p className="mt-1">
              Un fichier <code>.json</code> décrivant l&apos;aide :{" "}
              <code>pitch</code>, <code>objective</code>, <code>explain</code>{" "}
              (<code>win</code>, <code>turn</code>, <code>end</code>,{" "}
              <code>pitfalls</code>), et les listes{" "}
              <code>setup</code>, <code>turnOrder</code>, <code>actions</code>,{" "}
              <code>lexicon</code>, <code>icons</code>, <code>faq</code>,{" "}
              <code>scoring</code>. L&apos;import remplit ce formulaire sans
              enregistrer : relis, puis clique sur Enregistrer. « Exporter un
              modèle » télécharge ce que tu vois, avec une ligne vide dans
              chaque liste encore vide : un modèle à compléter, puis à
              réimporter. Les lignes laissées vides sont ignorées. Catégories
              d&apos;action : <code>principale</code>, <code>bonus</code>,{" "}
              <code>gratuite</code>, <code>reaction</code>,{" "}
              <code>finDeTour</code>. Astuce : donne le modèle et la règle du
              jeu à un assistant IA pour le faire remplir.
            </p>
          </details>
        </div>
      </div>

      <EditorCard
        id="explain"
        title="Expliquer le jeu"
        icon={<Lightbulb className="size-4" aria-hidden />}
        summary={explainSummary}
        open={openCard === "explain"}
        onToggle={toggleCard}
        page={pageField("fiche-expliquer")}
        bot={botTools("fiche-expliquer")}
        toReview={botCards.includes("fiche-expliquer")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-expliquer"))}
      >
        <div className="space-y-1.5">
          <Label htmlFor="pitch">En une phrase</Label>
          <Input id="pitch" {...register("pitch")} />
        </div>
        {EXPLAIN_FIELDS.map((field) => (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={field.name}>{field.label}</Label>
            <Textarea
              id={field.name}
              rows={2}
              placeholder={field.placeholder}
              {...register(field.name)}
            />
          </div>
        ))}
      </EditorCard>

      {/* Setup */}
      <EditorCard
        id="setup"
        title="Mise en place"
        icon={<Boxes className="size-4" aria-hidden />}
        summary={countLabel(values.setup.length, "étape")}
        open={openCard === "setup"}
        onToggle={toggleCard}
        page={pageField("fiche-mise-en-place")}
        bot={botTools("fiche-mise-en-place")}
        toReview={botCards.includes("fiche-mise-en-place")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-mise-en-place"))}
      >
        {setup.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Étape de mise en place" required {...register(`setup.${i}.title`)} />
            <Textarea placeholder="Détail (optionnel)" {...register(`setup.${i}.detail`)} />
            <Input placeholder="Variante par nb de joueurs (optionnel)" {...register(`setup.${i}.perPlayerCount`)} />
            <RemoveButton onClick={() => setup.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une étape" onClick={() => setup.append({ title: "", detail: "", perPlayerCount: "" })} />
      </EditorCard>

      {/* Ordre du tour */}
      <EditorCard
        id="turn"
        title="Tour de jeu"
        icon={<ListOrdered className="size-4" aria-hidden />}
        summary={countLabel(values.turnOrder.length, "étape")}
        open={openCard === "turn"}
        onToggle={toggleCard}
        page={pageField("fiche-tour")}
        bot={botTools("fiche-tour")}
        toReview={botCards.includes("fiche-tour")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-tour"))}
      >
        {turn.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Titre de l'étape" required {...register(`turnOrder.${i}.title`)} />
            <Input placeholder="Résumé court" required {...register(`turnOrder.${i}.summary`)} />
            <Textarea placeholder="Détail (optionnel)" {...register(`turnOrder.${i}.detail`)} />
            <RemoveButton onClick={() => turn.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une étape" onClick={() => turn.append({ title: "", summary: "", detail: "" })} />
      </EditorCard>

      {/* Actions */}
      <EditorCard
        id="actions"
        title="Actions"
        icon={<Zap className="size-4" aria-hidden />}
        summary={countLabel(values.actions.length, "action")}
        open={openCard === "actions"}
        onToggle={toggleCard}
        page={pageField("fiche-actions")}
        bot={botTools("fiche-actions")}
        toReview={botCards.includes("fiche-actions")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-actions"))}
      >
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
      </EditorCard>

      {/* Lexique */}
      <EditorCard
        id="lexicon"
        title="Lexique"
        icon={<BookOpen className="size-4" aria-hidden />}
        summary={countLabel(values.lexicon.length, "terme")}
        open={openCard === "lexicon"}
        onToggle={toggleCard}
        page={pageField("fiche-lexique")}
        bot={botTools("fiche-lexique")}
        toReview={botCards.includes("fiche-lexique")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-lexique"))}
      >
        {lex.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Terme" required {...register(`lexicon.${i}.term`)} />
            <Textarea placeholder="Définition" required {...register(`lexicon.${i}.definition`)} />
            <Input placeholder="Exemple (optionnel)" {...register(`lexicon.${i}.example`)} />
            <RemoveButton onClick={() => lex.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter un terme" onClick={() => lex.append({ term: "", definition: "", example: "" })} />
      </EditorCard>

      {/* Icônes */}
      <EditorCard
        id="icons"
        title="Icônes"
        icon={<Shapes className="size-4" aria-hidden />}
        summary={countLabel(values.icons.length, "icône")}
        open={openCard === "icons"}
        onToggle={toggleCard}
        page={pageField("fiche-icones")}
        bot={botTools("fiche-icones")}
        toReview={botCards.includes("fiche-icones")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-icones"))}
      >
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
      </EditorCard>

      {/* Scoring */}
      <EditorCard
        id="score"
        title="Score"
        icon={<Trophy className="size-4" aria-hidden />}
        summary={scoreSummary}
        open={openCard === "score"}
        onToggle={toggleCard}
        page={pageField("fiche-score")}
        bot={botTools("fiche-score")}
        toReview={botCards.includes("fiche-score")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-score"))}
      >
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
      </EditorCard>

      {/* FAQ */}
      <EditorCard
        id="faq"
        title="Questions"
        icon={<HelpCircle className="size-4" aria-hidden />}
        summary={countLabel(values.faq.length, "question")}
        open={openCard === "faq"}
        onToggle={toggleCard}
        page={pageField("fiche-questions")}
        bot={botTools("fiche-questions")}
        toReview={botCards.includes("fiche-questions")}
        onDone={() => setBotCards((marked) => marked.filter((c) => c !== "fiche-questions"))}
      >
        {faq.fields.map((f, i) => (
          <div key={f.id} className={rowCls}>
            <Input placeholder="Question" required {...register(`faq.${i}.q`)} />
            <Textarea placeholder="Réponse" required {...register(`faq.${i}.a`)} />
            <RemoveButton onClick={() => faq.remove(i)} />
          </div>
        ))}
        <AddButton label="Ajouter une question" onClick={() => faq.append({ q: "", a: "" })} />
      </EditorCard>

      <EditorCard
        id="notes"
        title="À ne pas oublier"
        icon={<AlertTriangle className="size-4" aria-hidden />}
        summary={countLabel(linesOf(values.tableNotes).length, "rappel")}
        open={openCard === "notes"}
        onToggle={toggleCard}
      >
        <div className="space-y-1.5">
          <Label htmlFor="tableNotes">Un rappel par ligne</Label>
          <Textarea id="tableNotes" rows={3} {...register("tableNotes")} />
        </div>
      </EditorCard>

      <div className="mt-3 flex gap-3">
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

/** Une fiche de l'éditeur. Repliée, son contenu reste monté : la saisie
 *  en cours n'est pas perdue quand on passe à une autre. */
function EditorCard({
  id,
  title,
  icon,
  summary,
  open,
  onToggle,
  page,
  bot,
  toReview = false,
  onDone,
  children,
}: {
  id: string;
  title: string;
  icon: React.ReactNode;
  summary: string;
  open: boolean;
  onToggle: (id: string) => void;
  page?: React.ReactNode;
  /** Les outils du bot pour cette fiche (marque « à relire », refaire). */
  bot?: React.ReactNode;
  /** Écrite par le bot et pas encore relue. */
  toReview?: boolean;
  /** « Terminer cette fiche » : elle est relue. */
  onDone?: () => void;
  children: React.ReactNode;
}) {
  const bodyId = `fiche-${id}`;
  return (
    <section
      className={cn(
        "rounded-xl border bg-card shadow-xs",
        open && "border-mustard-500",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => onToggle(id)}
        className="flex min-h-14 w-full items-center gap-3 px-4 text-left"
      >
        {icon}
        <span className="min-w-0 flex-1 font-medium">{title}</span>
        {toReview ? (
          <span className="shrink-0 rounded-full bg-mustard-300 px-2 py-0.5 text-xs font-semibold text-mustard-950">
            Bot · à relire
          </span>
        ) : null}
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {summary}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <div id={bodyId} hidden={!open} className="space-y-3 border-t p-4">
        {bot}
        {children}
        {page}
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onDone?.();
              onToggle(id);
            }}
          >
            {toReview ? "J'ai relu cette fiche" : "Terminer cette fiche"}
          </Button>
        </div>
      </div>
    </section>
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
