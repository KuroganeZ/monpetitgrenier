// « Rendu ✓ » : le jeu prêté est revenu sur l'étagère. Sur la fiche du jeu
// (menu ⋯) et dans Mes listes → Prêts. Pas de confirmation : le geste se
// fait jeu en main, et un prêt marqué rendu par erreur se refait en deux
// touches.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export type ReturnLoanAction = (
  loanId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  loanId: string;
  gameName: string;
  action: ReturnLoanAction;
  /** Libellé visible ; le nom lu cite toujours le jeu. */
  label?: string;
};

export function ReturnLoanButton({
  loanId,
  gameName,
  action,
  label = "Rendu",
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await action(loanId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${gameName} est de retour sur l'étagère`);
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={isPending}
      // Le nom lu commence par le libellé visible (WCAG 2.5.3), puis cite
      // le jeu : dans une liste, plusieurs « Rendu » ne se distinguent pas.
      aria-label={`${label} : ${gameName} est revenu`}
      className="shrink-0"
    >
      {isPending ? <Loader2 className="animate-spin" /> : <Check />}
      {label}
    </Button>
  );
}
