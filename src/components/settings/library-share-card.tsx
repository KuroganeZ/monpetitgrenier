// « Partager ma ludothèque » : le lien /l/[code] qui montre la collection
// en lecture seule à des amis, sans compte (cf. server/library-share.ts).
//
// Trois états : pas de lien (un bouton pour le créer) ; un lien (copier,
// partager, QR code, renouveler, couper). Renouveler et couper rendent les
// anciens liens inutilisables.
//
// Adresse et libellés réglables (props `path`, `labels`).

"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import QRCode from "qrcode";
import { Copy, Link2Off, Loader2, QrCode, RotateCcw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  shareCode: string | null;
  renewAction: () => Promise<{ ok: true; shareCode: string } | { ok: false; error: string }>;
  disableAction: () => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Début de l'adresse partagée, avant le code. */
  path?: string;
  labels?: {
    create: string;
    disable: string;
    disableConfirm: string;
    /** Titre proposé au partage natif du téléphone. */
    shareTitle: string;
  };
  testId?: string;
};

const LIBRARY_LABELS = {
  create: "Créer le lien de partage",
  disable: "Couper le partage",
  disableConfirm: "Couper le partage ? Le lien ne mènera plus nulle part.",
  shareTitle: "Ma ludothèque",
};

/** Au doigt, 44 px même sur un écran large (téléphone en paysage) : la
 * taille compacte des boutons suit la largeur, pas le pointeur. */
const TOUCH = "pointer-coarse:h-11 pointer-coarse:px-3";

/** L'origine de la page ne change pas : rien à écouter. */
const noSubscribe = () => () => {};

export function LibraryShareCard({
  shareCode,
  renewAction,
  disableAction,
  path = "/l",
  labels = LIBRARY_LABELS,
  testId = "library-share-url",
}: Props) {
  const [code, setCode] = useState(shareCode);
  // L'adresse complète dépend du domaine : connue seulement dans le
  // navigateur (vide au rendu serveur, sans écart d'hydratation).
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
  const [qr, setQr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const url = code && origin ? `${origin}${path}/${code}` : "";

  function renew(confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    startTransition(async () => {
      const r = await renewAction();
      if (!r.ok) return void toast.error(r.error);
      setCode(r.shareCode);
      setQr(null);
      toast.success(confirmText ? "Nouveau lien : l'ancien ne marche plus." : "Lien créé.");
    });
  }

  function disable() {
    if (!window.confirm(labels.disableConfirm)) return;
    startTransition(async () => {
      const r = await disableAction();
      if (!r.ok) return void toast.error(r.error);
      setCode(null);
      setQr(null);
      toast.success("Partage coupé.");
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié.");
    } catch {
      toast.error("Copie impossible.");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: labels.shareTitle, url });
      } catch {
        // Partage annulé : rien à dire.
      }
    } else {
      await copy();
    }
  }

  async function toggleQr() {
    if (qr) return setQr(null);
    try {
      setQr(await QRCode.toDataURL(url, { width: 240, margin: 1 }));
    } catch {
      toast.error("QR code impossible.");
    }
  }

  if (!code) {
    return (
      <Button type="button" onClick={() => renew()} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Share2 />}
        {labels.create}
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <p className="truncate rounded-lg border bg-muted px-3 py-2 font-mono text-sm" data-testid={testId}>
        {url || `${path}/${code}`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={share} disabled={!url} className={TOUCH}>
          <Share2 />
          Partager
        </Button>
        <Button type="button" variant="outline" onClick={copy} disabled={!url} className={TOUCH}>
          <Copy />
          Copier
        </Button>
        <Button type="button" variant="outline" onClick={toggleQr} disabled={!url} aria-pressed={qr != null} className={TOUCH}>
          <QrCode />
          QR code
        </Button>
      </div>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URI généré ici
        <img src={qr} alt={`QR code du lien ${url}`} width={200} height={200} className="rounded-lg bg-white p-2" />
      ) : null}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={TOUCH}
          disabled={pending}
          onClick={() => renew("Renouveler le lien ? L'ancien ne marchera plus.")}
        >
          <RotateCcw />
          Renouveler le lien
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={disable} className={TOUCH}>
          <Link2Off />
          {labels.disable}
        </Button>
      </div>
    </div>
  );
}
