// Sur la fiche d'un jeu : ce qu'on a remarqué au dernier retour de prêt,
// jusqu'à ce que ce soit réglé.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  loanId: string;
  note: string;
  /** « Revenu de chez Sacha le 3 novembre 2026 » */
  context: string;
  clearAction: (
    loanId: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function ReturnNote({ loanId, note, context, clearAction }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm text-mustard-950 dark:border-mustard-300/35 dark:bg-mustard-300/15 dark:text-mustard-100">
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      <p className="min-w-40 flex-1">
        <span className="font-medium">{note}</span>
        <span className="block text-xs opacity-80">{context}</span>
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const result = await clearAction(loanId);
            if (!result.ok) {
              toast.error(result.error);
              return;
            }
            router.refresh();
          })
        }
      >
        {isPending ? <Loader2 className="animate-spin" /> : <Check />}
        C&apos;est réglé
      </Button>
    </div>
  );
}
