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
//
// À côté, un QR code à montrer à table : l'ami qui arrive sans avoir reçu
// le lien le scanne sur ton téléphone. Généré dans le navigateur (lib
// qrcode, déjà utilisée ailleurs dans l'app), aucun appel externe.

"use client";

import { useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  MessageCircle,
  MessageSquare,
  QrCode,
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

type Props = {
  shareCode: string;
  title: string;
  /** « Mardi 27 octobre à 20 h 30 », ou « Date à choisir ». */
  dateLabel: string;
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
  dateLabel: string,
  location: string | null,
  url: string,
): string {
  const lines = [
    `🎲 ${title}`,
    `📅 ${dateLabel}`,
    ...(location ? [`📍 ${location}`] : []),
    "",
    `Tu en es ? 👉 ${url}`,
  ];
  return lines.join("\n");
}

export function ShareLink({ shareCode, title, dateLabel, location }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  async function openQr() {
    try {
      setQr(
        await QRCode.toDataURL(buildShareUrl(shareCode), {
          width: 280,
          margin: 1,
        }),
      );
    } catch {
      setQr(null);
    }
    setQrOpen(true);
  }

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
    const message = buildShareMessage(title, dateLabel, location, url);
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
    const message = buildShareMessage(title, dateLabel, location, url);
    // sms: ouvre l'app SMS native sur mobile. Sur desktop, comportement
    // dépend du système (peut ouvrir Messages sur Mac, rien ailleurs).
    window.location.href = `sms:?body=${encodeURIComponent(message)}`;
    setOpen(false);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 text-sm">
        <span className="min-w-0 flex-1 basis-36 truncate font-mono text-xs text-muted-foreground">
          /n/{shareCode}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={openQr}
          className="ml-auto shrink-0"
          aria-label="Afficher le QR code de l'invitation"
        >
          <QrCode />
          <span className="hidden min-[400px]:inline">QR code</span>
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => setOpen(true)}
          className="shrink-0"
        >
          <Share2 />
          Partager
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={copyLink} className="min-h-11 cursor-pointer rounded-xl border px-3 font-semibold">
          {copied ? "Lien copié" : "Copier le lien"}
        </button>
        <a href={`/n/${shareCode}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
          Voir côté invité <span className="sr-only">(nouvel onglet)</span>↗
        </a>
      </div>
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Scanne pour rejoindre</DialogTitle>
            <DialogDescription>
              {title} · {dateLabel}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr}
                alt={`QR code vers l'invitation « ${title} »`}
                width={280}
                height={280}
                className="rounded-lg border bg-white p-2"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Le QR code n&apos;a pas pu être créé : partage le lien.
              </p>
            )}
            <p className="break-all text-center font-mono text-xs text-muted-foreground">
              {buildShareUrl(shareCode)}
            </p>
          </div>
        </DialogContent>
      </Dialog>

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
            {buildShareMessage(
              title,
              dateLabel,
              location,
              buildShareUrl(shareCode),
            )}
          </div>

          {/* Actions de partage */}
          <div className="grid grid-cols-1 gap-2">
            <Button
              type="button"
              onClick={openWhatsApp}
              className="justify-start bg-sapin-600 hover:bg-sapin-700 dark:bg-sapin-700 dark:hover:bg-sapin-600"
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
