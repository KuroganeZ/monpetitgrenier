// Bouton pour copier le lien d'invitation d'une soirée.

"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  shareCode: string;
};

export function ShareLink({ shareCode }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/n/${shareCode}`
        : `/n/${shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Lien copié dans le presse-papiers");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier — copie le lien manuellement.");
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
      <span className="truncate font-mono text-xs text-muted-foreground">
        /n/{shareCode}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={copy}
        className="ml-auto shrink-0"
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copié" : "Copier le lien"}
      </Button>
    </div>
  );
}
