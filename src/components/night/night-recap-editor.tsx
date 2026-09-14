// Éditeur des notes post-soirée (recap).
// Affichage / édition inline : si pas en édition, on montre le texte
// ou un placeholder + bouton "Éditer". Sinon, textarea + Enregistrer / Annuler.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Edit, Loader2, NotebookPen, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  nightId: string;
  initial: string;
  action: (nightId: string, recap: string) => Promise<ActionResult>;
};

export function NightRecapEditor({ nightId, initial, action }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initial);

  function startEdit() {
    setValue(initial);
    setEditing(true);
  }

  function cancel() {
    setValue(initial);
    setEditing(false);
  }

  function handleSave() {
    startTransition(async () => {
      const result = await action(nightId, value);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Notes enregistrées");
      setEditing(false);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="space-y-2">
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={5}
          maxLength={5000}
          placeholder="Ce qu'on a joué, l'ambiance, les anecdotes, qui a gagné..."
          disabled={isPending}
          autoFocus
        />
        <div className="flex gap-2">
          <Button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            size="sm"
          >
            {isPending ? <Loader2 className="animate-spin" /> : <Save />}
            Enregistrer
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={cancel}
            disabled={isPending}
            size="sm"
          >
            <X />
            Annuler
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {initial ? (
        <p className="whitespace-pre-line rounded-lg bg-card shadow-xs p-4 text-sm leading-relaxed">
          {initial}
        </p>
      ) : (
        <p className="rounded-lg border border-dashed bg-muted/30 p-4 text-sm italic text-muted-foreground">
          Pas encore de notes. Tu pourras revenir y mettre les anecdotes
          de la soirée.
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={startEdit}
      >
        {initial ? <Edit /> : <NotebookPen />}
        {initial ? "Modifier les notes" : "Ajouter des notes"}
      </Button>
    </div>
  );
}
