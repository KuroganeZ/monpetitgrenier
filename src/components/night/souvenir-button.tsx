// « Carte souvenir » : partage l'image du bilan d'une soirée terminée
// (app/n/[shareCode]/souvenir).
//
// Au téléphone, la feuille de partage du système reçoit directement
// l'image (WhatsApp, Messages, Photos…). Ailleurs, ou si le partage de
// fichier n'existe pas, l'image s'ouvre dans un nouvel onglet, d'où on
// peut l'enregistrer.

"use client";

import { useState } from "react";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  shareCode: string;
  title: string;
};

export function SouvenirButton({ shareCode, title }: Props) {
  const [busy, setBusy] = useState(false);
  const url = `/n/${shareCode}/souvenir`;

  async function share() {
    setBusy(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], "souvenir-de-soiree.png", {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else {
        window.open(url, "_blank", "noopener");
      }
    } catch (e) {
      // Partage annulé par l'utilisateur : rien à dire.
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("La carte souvenir n'a pas pu être préparée.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" onClick={share} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <ImageDown />}
      Carte souvenir
    </Button>
  );
}
