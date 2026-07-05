// Import d'une collection BGG entière par pseudo. Champ + bouton ;
// l'import (réseau BGG + création en base) peut durer quelques secondes →
// état "en cours". Résumé via toast, puis refresh de la page.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ImportResult =
  | { ok: true; imported: number; skipped: number; failed: number }
  | { ok: false; error: string };

export function BggCollectionImport({
  action,
}: {
  action: (username: string) => Promise<ImportResult>;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit() {
    const u = username.trim();
    if (u === "") return;
    startTransition(async () => {
      const r = await action(u);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (r.imported === 0 && r.skipped === 0 && r.failed === 0) {
        toast.info("Aucun jeu possédé ou en wishlist trouvé pour ce pseudo.");
      } else if (r.imported === 0 && r.skipped === 0) {
        // Des jeux ont été trouvés mais aucun n'a pu être importé.
        toast.error(
          `${r.failed} jeu${r.failed > 1 ? "x" : ""} trouvé${r.failed > 1 ? "s" : ""} mais import impossible. Réessaie plus tard.`,
        );
      } else {
        const parts = [
          `${r.imported} importé${r.imported > 1 ? "s" : ""}`,
          `${r.skipped} déjà présent${r.skipped > 1 ? "s" : ""}`,
        ];
        if (r.failed > 0) parts.push(`${r.failed} échec${r.failed > 1 ? "s" : ""}`);
        toast.success(parts.join(", ") + ".");
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Ton pseudo BoardGameGeek"
        autoComplete="off"
        disabled={isPending}
        aria-label="Pseudo BoardGameGeek"
      />
      <Button
        type="button"
        onClick={submit}
        disabled={isPending || username.trim() === ""}
        className="shrink-0"
      >
        <Download />
        {isPending ? "Import en cours…" : "Importer la collection"}
      </Button>
    </div>
  );
}
