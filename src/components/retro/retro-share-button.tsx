// « Partager » une carte de la rétrospective : son image au format story
// (app/(plein-ecran)/retro/[annee]/carte/[carte]).
//
// Comme la carte souvenir d'une soirée (components/night/souvenir-button) :
// au téléphone, la feuille de partage du système reçoit directement
// l'image (WhatsApp, Messages, Photos…). Ailleurs, ou si le partage de
// fichier n'existe pas, l'image se télécharge.

"use client";

import { useState } from "react";
import { Loader2, Share } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  /** Adresse de l'image PNG. */
  url: string;
  /** Nom du fichier partagé ou téléchargé. */
  fileName: string;
  /** Texte qui accompagne le partage. */
  text: string;
};

export function RetroShareButton({ url, fileName, text }: Props) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(href);
      }
    } catch (e) {
      // Partage annulé par l'utilisateur : rien à dire.
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("L'image n'a pas pu être préparée.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" onClick={share} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <Share />}
      Partager
    </Button>
  );
}
