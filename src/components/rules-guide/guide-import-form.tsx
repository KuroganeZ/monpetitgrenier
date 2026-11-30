// Formulaire d'import d'un guide des règles (JSON).
//
// 1. On lit le fichier dans le navigateur et on le valide avec le même
//    schéma Zod que le serveur → aperçu immédiat, ou liste des erreurs.
// 2. « Enregistrer » envoie le contenu à la Server Action, qui revalide.
// Le fichier n'est jamais stocké tel quel : seules les données validées le sont.

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  incompleteCoverage,
  rulesGuideImportSchema,
  type RulesGuide,
} from "@/lib/validation/rules-guide";
import { formatGuideIssues } from "@/lib/rules-guide/import-errors";

type Result = { ok: true } | { ok: false; error: string };

type Props = {
  gameId: string;
  gameName: string;
  gameBggId: number | null;
  hasExisting: boolean;
  importAction: (gameId: string, payload: unknown) => Promise<Result>;
  deleteAction: (gameId: string) => Promise<Result>;
};

export function GuideImportForm({
  gameId,
  gameName,
  gameBggId,
  hasExisting,
  importAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [guide, setGuide] = useState<RulesGuide | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de ré-importer le même fichier
    if (!file) return;
    setFileName(file.name);
    setGuide(null);
    setErrors([]);

    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      setErrors(["Ce fichier n'est pas un JSON lisible."]);
      return;
    }
    const parsed = rulesGuideImportSchema.safeParse(json);
    if (!parsed.success) {
      // Traduites, nommées et regroupées (lib/rules-guide/import-errors).
      setErrors(formatGuideIssues(parsed.error.issues, json));
      return;
    }
    setGuide(parsed.data);
  }

  function onSave() {
    if (!guide) return;
    startTransition(async () => {
      const res = await importAction(gameId, guide);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Guide enregistré.");
      router.push(`/library/${gameId}/guide`);
    });
  }

  function onDelete() {
    if (!window.confirm(`Supprimer le guide des règles de ${gameName} ?`)) return;
    startTransition(async () => {
      const res = await deleteAction(gameId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Guide supprimé.");
      router.push(`/library/${gameId}?onglet=regles`);
    });
  }

  const bggMismatch =
    guide?.jeu.bggId != null && gameBggId != null && guide.jeu.bggId !== gameBggId;
  const incomplete = guide ? incompleteCoverage(guide) : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={onFile}
          aria-label="Fichier du guide (JSON)"
        />
        <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
          <Upload />
          Choisir un fichier JSON
        </Button>
        {fileName ? <span className="text-sm text-muted-foreground">{fileName}</span> : null}
      </div>

      {errors.length > 0 ? (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-destructive">
            <AlertTriangle className="size-4" aria-hidden />
            Fichier refusé — {errors.length > 1 ? `${errors.length} problèmes à corriger` : "un problème à corriger"}
          </p>
          <p className="mt-1 text-muted-foreground">
            Corrige le fichier JSON puis choisis-le à nouveau. Rien n&apos;a été enregistré.
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {guide ? (
        <section aria-label="Aperçu du guide" className="rounded-xl bg-card p-5 text-sm shadow-xs">
          <p className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
            Guide valide : {guide.jeu.nom}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            <dt className="text-muted-foreground">Fiches</dt>
            <dd>{guide.fiches.length}</dd>
            <dt className="text-muted-foreground">Termes du lexique</dt>
            <dd>{guide.lexique.length}</dd>
            <dt className="text-muted-foreground">Points à vérifier</dt>
            <dd>{guide.pointsAVerifier.length}</dd>
            <dt className="text-muted-foreground">Statut</dt>
            <dd>{guide.statut === "valide" ? "Validé" : "Brouillon"}</dd>
            <dt className="text-muted-foreground">Version</dt>
            <dd>{guide.version ?? "—"}</dd>
          </dl>
          {bggMismatch ? (
            <p className="mt-3 rounded-md bg-mustard-50 px-3 py-2 text-mustard-900 dark:bg-mustard-950 dark:text-mustard-200">
              Attention : ce guide vise le jeu BGG n° {guide.jeu.bggId}, mais {gameName} est le
              n° {gameBggId}. Vérifie que c&apos;est le bon jeu.
            </p>
          ) : null}
          {incomplete.length > 0 ? (
            <p className="mt-3 text-muted-foreground">
              Couverture incomplète : {incomplete.map((c) => c.sujet).join(", ")}.
            </p>
          ) : null}
          <Button type="button" className="mt-4" onClick={onSave} disabled={pending}>
            {hasExisting ? "Remplacer le guide actuel" : "Enregistrer le guide"}
          </Button>
        </section>
      ) : null}

      {hasExisting ? (
        <div className="border-t pt-5">
          <Button type="button" variant="ghost" onClick={onDelete} disabled={pending}>
            <Trash2 />
            Supprimer le guide
          </Button>
        </div>
      ) : null}
    </div>
  );
}
