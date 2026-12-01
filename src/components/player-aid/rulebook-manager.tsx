// Page d'édition de l'aide : envoyer et retirer les livrets PDF d'un jeu.

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookMarked, FileUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  BOT_MAX_PDF_BYTES,
  MAX_RULEBOOKS_PER_GAME,
  MAX_UPLOAD_BYTES,
  megabytes,
  rulebookUploadResultSchema,
  uploadNote,
} from "@/lib/validation/rulebook";

type Book = { id: string; title: string; sizeBytes: number };

type Props = {
  gameId: string;
  rulebooks: Book[];
  deleteAction: (
    id: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Le bot peut rédiger un brouillon d'aide : on le rappelle à l'envoi. */
  canDraft: boolean;
};

export function RulebookManager({
  gameId,
  rulebooks,
  deleteAction,
  canDraft,
}: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // Retirer se confirme d'un second toucher sur le même bouton.
  const [confirming, setConfirming] = useState<string | null>(null);
  const [isDeleting, startDeleting] = useTransition();

  async function upload(file: File) {
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error("Ce fichier dépasse 150 Mo.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("gameId", gameId);
      body.append("file", file);
      const response = await fetch("/livrets", { method: "POST", body });
      const json: unknown = await response.json();
      const result = rulebookUploadResultSchema.safeParse(json);
      if (!result.success) {
        const error = (json as { error?: unknown } | null)?.error;
        toast.error(typeof error === "string" ? error : "L'envoi a échoué.");
        return;
      }
      const note = uploadNote(result.data.size, result.data.compressing);
      const description =
        note ??
        (canDraft
          ? "Le bot peut maintenant pré-remplir l'aide : bouton « Pré-remplir depuis le livret », en haut de la page."
          : null);
      toast.success(
        "Livret ajouté",
        description ? { description, duration: 10_000 } : undefined,
      );
      router.refresh();
    } catch {
      toast.error("L'envoi a échoué. Réessaie.");
    } finally {
      setUploading(false);
    }
  }

  function remove(id: string) {
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    setConfirming(null);
    startDeleting(async () => {
      const result = await deleteAction(id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Livret retiré");
      router.refresh();
    });
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
      <h2 className="flex items-center gap-2 font-medium">
        <BookMarked className="size-4" aria-hidden />
        Livrets de règles
      </h2>

      {rulebooks.length > 0 ? (
        <ul className="divide-y">
          {rulebooks.map((book) => (
            <li key={book.id} className="flex items-center gap-2 py-2">
              <a
                href={`/livrets/${book.id}`}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate font-medium underline-offset-2 hover:underline"
              >
                {book.title}
              </a>
              <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {megabytes(book.sizeBytes)}
                {book.sizeBytes > BOT_MAX_PDF_BYTES ? (
                  <span className="block">trop lourd pour Griotte</span>
                ) : null}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isDeleting}
                aria-label={
                  confirming === book.id
                    ? `Confirmer le retrait de ${book.title}`
                    : `Retirer ${book.title}`
                }
                onClick={() => remove(book.id)}
              >
                <Trash2 />
                {confirming === book.id ? "Confirmer" : "Retirer"}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {rulebooks.length < MAX_RULEBOOKS_PER_GAME ? (
        <>
          <input
            ref={input}
            type="file"
            accept="application/pdf,.pdf"
            aria-label="Choisir un livret PDF"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={uploading}
            onClick={() => input.current?.click()}
          >
            {uploading ? <Loader2 className="animate-spin" /> : <FileUp />}
            {uploading ? "Envoi en cours…" : "Ajouter un livret (PDF, 150 Mo)"}
          </Button>
        </>
      ) : null}
    </section>
  );
}
