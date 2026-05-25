// Bouton de partage du lien d'invitation d'une soirée.
//
// Affiche la zone du lien (raccourci visuel /n/[shareCode]) et un bouton
// "Partager" qui ouvre un Dialog avec 3 actions :
//   - WhatsApp  → ouvre wa.me avec le message pré-formatté (universel,
//                 marche en desktop et mobile via redirection app)
//   - SMS       → ouvre l'app SMS native du téléphone (mobile surtout)
//   - Copier    → copie juste l'URL pour coller où on veut
//
// Le message pré-formatté contient titre + date + lieu + URL, prêt à
// envoyer sans rien retoucher.

"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatNightDate } from "@/lib/format-date";

type Props = {
  shareCode: string;
  title: string;
  date: Date;
  location: string | null;
};

/** Construit l'URL absolue côté client (origin courant + /n/[shareCode]). */
function buildShareUrl(shareCode: string): string {
  if (typeof window === "undefined") return `/n/${shareCode}`;
  return `${window.location.origin}/n/${shareCode}`;
}

/** Compose un message court avec date + lieu + URL prêt à envoyer. */
function buildShareMessage(
  title: string,
  date: Date,
  location: string | null,
  url: string,
): string {
  const lines = [
    `🎲 ${title}`,
    `📅 ${formatNightDate(date)}`,
    ...(location ? [`📍 ${location}`] : []),
    "",
    `Réponds ici : ${url}`,
  ];
  return lines.join("\n");
}

export function ShareLink({ shareCode, title, date, location }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = buildShareUrl(shareCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Lien copié dans le presse-papiers");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier — copie le lien manuellement.");
    }
  }

  function openWhatsApp() {
    const url = buildShareUrl(shareCode);
    const message = buildShareMessage(title, date, location, url);
    // wa.me marche partout : ouvre WhatsApp Web sur desktop, l'app
    // native sur mobile (avec deep link).
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
    setOpen(false);
  }

  function openSms() {
    const url = buildShareUrl(shareCode);
    const message = buildShareMessage(title, date, location, url);
    // sms: ouvre l'app SMS native sur mobile. Sur desktop, comportement
    // dépend du système (peut ouvrir Messages sur Mac, rien ailleurs).
    window.location.href = `sms:?body=${encodeURIComponent(message)}`;
    setOpen(false);
  }

  return (
    <>
      <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
        <span className="truncate font-mono text-xs text-muted-foreground">
          /n/{shareCode}
        </span>
        <Button
          type="button"
          size="sm"
          onClick={() => setOpen(true)}
          className="ml-auto shrink-0"
        >
          <Share2 />
          Partager
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="size-5" />
              Partager l&apos;invitation
            </DialogTitle>
            <DialogDescription>
              Le message contient le titre, la date et le lien.
            </DialogDescription>
          </DialogHeader>

          {/* Preview du message qui sera envoyé */}
          <div className="rounded-md border bg-muted/30 p-3 text-sm whitespace-pre-line text-muted-foreground">
            {buildShareMessage(title, date, location, buildShareUrl(shareCode))}
          </div>

          {/* Actions de partage */}
          <div className="grid grid-cols-1 gap-2">
            <Button
              type="button"
              onClick={openWhatsApp}
              className="justify-start bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600"
            >
              <MessageCircle />
              WhatsApp
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={openSms}
              className="justify-start"
            >
              <MessageSquare />
              SMS
              <span className="ml-auto text-xs text-muted-foreground">
                Mobile
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={copyLink}
              className="justify-start"
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Lien copié" : "Copier juste le lien"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
