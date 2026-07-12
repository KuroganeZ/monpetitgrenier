// Relance assistée : copie un récap texte de la soirée (qui vient, qui n'a
// pas répondu, lien d'invitation) prêt à coller dans WhatsApp/SMS. Pas de
// notifications serveur dans l'app (choix RGPD/simplicité) — c'est la
// béquille de relance manuelle.

"use client";

import { ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  title: string;
  dateText: string;
  location: string | null;
  yes: string[];
  maybe: string[];
  no: string[];
  /** Inscrits sans réponse RSVP. */
  pending: string[];
  shareCode: string;
};

export function CopyRecapButton({
  title,
  dateText,
  location,
  yes,
  maybe,
  no,
  pending,
  shareCode,
}: Props) {
  async function copy() {
    const lines = [
      `🎲 ${title} — ${dateText}`,
      location ? `📍 ${location}` : null,
      yes.length ? `✅ Présents : ${yes.join(", ")}` : null,
      maybe.length ? `🤔 Peut-être : ${maybe.join(", ")}` : null,
      no.length ? `❌ Absents : ${no.join(", ")}` : null,
      pending.length ? `⏳ Sans réponse : ${pending.join(", ")}` : null,
      "",
      `👉 Réponds ici : ${window.location.origin}/n/${shareCode}`,
    ].filter((l): l is string => l !== null);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Récap copié — colle-le dans WhatsApp/SMS.");
    } catch {
      toast.error("Copie impossible.");
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy}>
      <ClipboardList />
      Copier le récap
    </Button>
  );
}
