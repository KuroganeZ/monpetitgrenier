"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Props = {
  nightId: string;
  current: string | null;
  suggested: string | null;
  options: { id: string; name: string; votes: number }[];
  action: (input: { nightId: string; expected: string | null; proposalId: string | null })
    => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function NightChoice({ nightId, current, suggested, options, action }: Props) {
  const [draft, setDraft] = useState(current ?? suggested ?? options[0]?.id ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const available = options.some(o => o.id === draft);
  function confirm(proposalId: string | null) {
    setError("");
    start(async () => {
      try {
        const result = await action({ nightId, expected: current, proposalId });
        if (!result.ok) setError(result.error);
        router.refresh();
      } catch {
        setError("Impossible de confirmer le choix. Actualise la soirée pour le vérifier.");
      }
    });
  }
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <label className="block text-sm font-semibold">
        Jeu à annoncer aux invités
        <select className="mt-2 block min-h-11 w-full min-w-0 rounded-xl border bg-background px-3"
          value={available ? draft : ""} disabled={pending} onChange={e => setDraft(e.target.value)}>
          {!available && <option value="">Choisir un jeu</option>}
          {options.map(o => (
            <option key={o.id} value={o.id}>{o.name} · {o.votes} vote{o.votes > 1 ? "s" : ""}</option>
          ))}
        </select>
      </label>
      <p className="text-sm text-muted-foreground">Le choix apparaît dans l’invitation. Les votes restent ouverts.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="min-h-11 cursor-pointer rounded-xl bg-[#123d35] px-4 text-sm font-semibold text-white disabled:opacity-65 motion-safe:transition motion-safe:active:scale-95"
          disabled={pending || !available || current === draft} onClick={() => confirm(draft)}>
          {pending ? "Enregistrement…" : current ? "Remplacer le choix" : "Confirmer le jeu"}
        </button>
        {current && <button type="button" className="min-h-11 cursor-pointer rounded-xl border px-3 text-sm"
          disabled={pending} onClick={() => confirm(null)}>Retirer le choix</button>}
      </div>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>
  );
}
