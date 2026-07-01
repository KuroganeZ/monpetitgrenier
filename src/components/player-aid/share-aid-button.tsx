// Partage de l'aide "à la table" : QR + lien vers la vue publique read-only
// /aide/[gameId]. QR généré côté client (lib qrcode, aucun appel externe).
//
// ponytail: le token public = le gameId (cuid non devinable), pas de colonne
// shareCode dédiée. Plafond : si un partage plus contrôlé/révocable devient
// nécessaire → ajouter un shareCode sur PlayerAid.

"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ShareAidButton({ gameId }: { gameId: string }) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  async function openShare() {
    const u = `${window.location.origin}/aide/${gameId}`;
    setUrl(u);
    try {
      setQr(await QRCode.toDataURL(u, { width: 240, margin: 1 }));
    } catch {
      setQr(null);
    }
    setOpen(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié.");
    } catch {
      toast.error("Copie impossible.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openShare}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <Share2 className="size-3.5" aria-hidden />
        Partager
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Partager à la table</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr}
                alt="QR code vers l'aide de jeu"
                width={240}
                height={240}
                className="rounded-lg border"
              />
            ) : null}
            <p className="break-all text-center text-xs text-muted-foreground">
              {url}
            </p>
            <Button type="button" variant="outline" onClick={copyLink}>
              Copier le lien
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
